import { invalid } from "~/lib/commands/errors";
import { MAX_COMMANDS_PER_CALL } from "~/lib/commands/limits";
import type { BatchCommand } from "~/lib/commands/applyBatch";
import type { RunOutput } from "~/lib/commands/run";
import { CATALOG_SCOPE } from "~/lib/history/history";
import { defineTool, type ToolDeps, type ToolDepsFn, type ToolHandlers } from "./context";
import { agentActor, optionalProject } from "./session";

/** Checks the list of commands of the call and returns it in the form the runner takes. */
export function parseCommands(raw: unknown, path = "commands"): BatchCommand[] {
  if (!Array.isArray(raw) || raw.length === 0) throw invalid("commands must be a list with at least one command.", path);
  if (raw.length > MAX_COMMANDS_PER_CALL) {
    throw invalid(`At most ${MAX_COMMANDS_PER_CALL} commands per call, got ${raw.length}. Split the work into several calls.`, path);
  }
  return raw.map((entry, index) => {
    const here = `${path}[${index}]`;
    if (entry === null || typeof entry !== "object" || typeof (entry as { command?: unknown }).command !== "string") {
      throw invalid("Each entry needs a command name and, if the command takes any, args.", `${here}.command`);
    }
    const { command, args } = entry as { command: string; args?: unknown };
    return { command, args };
  });
}

/** What a run answers: one result per command, the history step and the number of rows written. */
export function answerOf(out: RunOutput, note?: string): Record<string, unknown> {
  return {
    results: out.results.map(({ command, ok, ids, summary, data }) => ({ command, ok, ids, summary, ...(data !== undefined ? { data } : {}) })),
    historySeq: out.historySeq,
    changed: out.changed,
    ...(note ? { note } : {}),
  };
}

/**
 * Commands that turn curves into points take a deviation. The call-wide `maxDeviation` goes to
 * every command that offers the field and does not name its own.
 */
function withDeviation(deps: ToolDeps, commands: BatchCommand[], maxDeviation: unknown): BatchCommand[] {
  if (maxDeviation === undefined) return commands;
  if (typeof maxDeviation !== "number" || !(maxDeviation > 0)) throw invalid("maxDeviation must be a number greater than 0 (mm).", "maxDeviation");
  return commands.map((entry) => {
    if (!deps.runner.registry.has(entry.command)) return entry;
    const offers = deps.runner.registry.get(entry.command).input.properties?.maxDeviation !== undefined;
    const args = (entry.args ?? {}) as Record<string, unknown>;
    return offers && args.maxDeviation === undefined ? { ...entry, args: { ...args, maxDeviation } } : entry;
  });
}

export const createApplyCommandsTools = (deps: ToolDepsFn): ToolHandlers => ({
  apply_commands: defineTool(async (input) => {
    const actor = agentActor(input);
    const commands = parseCommands(input.commands);
    const d = await deps();
    const project = await optionalProject(d, input.project);
    const out = await d.runner.run({
      actor,
      scope: project ?? CATALOG_SCOPE,
      commands: withDeviation(d, commands, input.maxDeviation),
      allowDestructive: false,
    });
    return answerOf(out);
  }),
});
