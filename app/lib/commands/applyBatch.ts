import { enablePatches, produceWithPatches } from "immer";
import type { Doc, DocPatch } from "~/lib/document/types";
import { CommandError, invalid } from "./errors";
import type { Actor, CommandRegistry, CommandResult } from "./registry";

enablePatches();

export interface BatchCommand {
  command: string;
  args?: unknown;
}

export interface BatchInput {
  commands: readonly BatchCommand[];
  actor: Actor;
  /** Only the destructive tool sets this for agents (contracts/tools.md, `delete_items`). */
  allowDestructive?: boolean;
}

export interface BatchResult extends CommandResult {
  command: string;
  ok: true;
}

export interface BatchOutcome {
  doc: Doc;
  patches: DocPatch[];
  inverse: DocPatch[];
  results: BatchResult[];
}

export interface BatchDeps {
  newId(): string;
}

const REF = /^#(\d+)\.ids\[(\d+)\]$/;

/** Replace `{ "ref": "#0.ids[0]" }` by the id the earlier command produced. */
function resolveRefs(value: unknown, results: readonly BatchResult[], index: number, path: string): unknown {
  if (Array.isArray(value)) return value.map((v, i) => resolveRefs(v, results, index, `${path}[${i}]`));
  if (value === null || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length === 1 && keys[0] === "ref") {
    const text = record.ref;
    const match = typeof text === "string" ? REF.exec(text) : null;
    if (!match) throw invalid(`"${String(text)}" is not a reference like #0.ids[0].`, `${path}.ref`);
    const source = Number(match[1]);
    const slot = Number(match[2]);
    if (source >= index) throw invalid(`Reference ${String(text)} points to a command that has not run yet.`, `${path}.ref`);
    const id = results[source]?.ids[slot];
    if (id === undefined) {
      throw invalid(`Command ${source} produced no id at position ${slot}.`, `${path}.ref`);
    }
    return id;
  }
  return Object.fromEntries(Object.entries(record).map(([k, v]) => [k, resolveRefs(v, results, index, `${path}.${k}`)]));
}

function inBatch(error: CommandError, index: number): CommandError {
  return new CommandError({
    code: error.code,
    message: error.message,
    path: error.path === undefined ? `commands[${index}]` : `commands[${index}].${error.path}`,
    validValues: error.validValues,
    commandIndex: index,
  });
}

/**
 * Runs commands on a draft, in order, each seeing what the ones before it produced; `results` collects their answers and is
 * what `ref` points into. A failure is an error of the command at its place in the list. `applyBatch` uses it, and so can a
 * command that is made of other commands (an example project), so that all of it stays one step.
 */
export function runInline(
  draft: Doc,
  registry: CommandRegistry,
  commands: readonly BatchCommand[],
  ctx: { actor: Actor; newId(): string },
  results: BatchResult[] = [],
): BatchResult[] {
  commands.forEach((entry, index) => {
    try {
      const def = registry.get(entry.command);
      const args = resolveRefs(entry.args ?? {}, results, index, "args");
      registry.validateArgs(entry.command, args);
      const result = def.run(draft, args as Record<string, unknown>, ctx);
      // Read commands answer from the draft. Its proxies die with the batch, so the answer is
      // copied to plain data now, while they are still alive.
      if (result.data !== undefined) result.data = JSON.parse(JSON.stringify(result.data));
      results.push({ command: entry.command, ok: true, ...result });
    } catch (error) {
      throw error instanceof CommandError ? inBatch(error, index) : error;
    }
  });
  return results;
}

/**
 * Run a list of commands as one step: all or nothing (FR-035). Every command sees the state the
 * ones before it produced. A user lock is checked against the document as it was before the
 * batch, and a batch that touches a locked part or object changes nothing and fails with `locked`.
 */
export function applyBatch(
  doc: Doc,
  registry: CommandRegistry,
  input: BatchInput,
  deps: BatchDeps,
): BatchOutcome {
  const { actor } = input;

  // Refuse what the actor may not run before anything runs.
  input.commands.forEach((entry, index) => {
    try {
      const def = registry.get(entry.command);
      if (actor.kind === "agent" && def.actors === "user") {
        throw new CommandError({
          code: "unknown_command",
          message: `"${def.name}" is reserved for the user and not offered to agents.`,
          path: "command",
        });
      }
      if (actor.kind === "agent" && def.effect === "destructive" && !input.allowDestructive) {
        throw new CommandError({
          code: "needs_destructive",
          message: `"${def.name}" destroys data: use delete_items, which asks the user first.`,
          path: "command",
        });
      }
    } catch (error) {
      throw error instanceof CommandError ? inBatch(error, index) : error;
    }
  });

  const results: BatchResult[] = [];
  const ctx = { actor, newId: deps.newId };

  const [next, patches, inverse] = produceWithPatches(doc, (draft) => {
    runInline(draft, registry, input.commands, ctx, results);
  });

  if (actor.kind === "agent") {
    const blocked = firstLockedRow(doc, patches);
    if (blocked) throw new CommandError({ code: "locked", message: blocked, path: "commands" });
  }

  return { doc: next as Doc, patches: patches as DocPatch[], inverse: inverse as DocPatch[], results };
}

/** Message for the first existing, user-locked part or object the patches touch, else null. */
function firstLockedRow(before: Doc, patches: readonly { path: (string | number)[] }[]): string | null {
  const partLocked = (id: string): boolean => {
    const part = before.parts[id];
    if (!part) return false;
    return part.locked || (part.objectId !== null && before.objects[part.objectId]?.locked === true);
  };
  const objectLocked = (id: string): boolean => {
    const object = before.objects[id];
    if (!object) return false;
    return object.locked || Object.values(before.parts).some((p) => p.objectId === id && p.locked);
  };

  for (const { path } of patches) {
    const [table, id] = path;
    if (typeof id !== "string") continue;
    if (table === "parts" && partLocked(id)) {
      return `Part "${before.parts[id]!.name || id}" (${id}) is locked by the user.`;
    }
    if (table === "objects" && objectLocked(id)) {
      return `Object "${before.objects[id]!.name || id}" (${id}) is locked by the user, or one of its parts is.`;
    }
  }
  return null;
}
