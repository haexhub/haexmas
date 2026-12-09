import { CommandError, invalid } from "~/lib/commands/errors";
import type { Actor } from "~/lib/commands/registry";
import type { ToolDeps } from "./context";

/** What the tools share: which project a call means, who the caller is, how a read is run. */

const MAX_AGENT = 80;
const MAX_BRIEF = 400;

const notFound = (id: string, path: string): CommandError =>
  new CommandError({ code: "not_found", message: `There is no project "${id}". Take the id from list_projects.`, path });

/** Makes sure the project is loaded and returns its id; a project nobody opened yet is loaded now. */
async function load(deps: ToolDeps, id: string, path: string): Promise<string> {
  await deps.store.enqueue(async () => {
    if (deps.store.doc.projects[id]) return;
    if (!(await deps.store.loadProject(id))) throw notFound(id, path);
  });
  return id;
}

/**
 * The project a call means: the one named, or the only one that is open (contracts/tools.md).
 * With none or several open and no name the call fails with `no_project` and says which are open.
 */
export async function resolveProject(deps: ToolDeps, given: unknown, path = "project"): Promise<string> {
  if (typeof given === "string" && given !== "") return load(deps, given, path);
  const open = Object.keys(deps.store.doc.projects);
  if (open.length === 1) return open[0]!;
  throw new CommandError({
    code: "no_project",
    message:
      open.length === 0
        ? "No project is open. Name one in project, taking its id from list_projects."
        : "Several projects are open. Name the one you mean in project.",
    path,
    validValues: open,
  });
}

/** Like `resolveProject`, but null when the call names none and not exactly one is open. */
export async function optionalProject(deps: ToolDeps, given: unknown, path = "project"): Promise<string | null> {
  if (typeof given === "string" && given !== "") return load(deps, given, path);
  const open = Object.keys(deps.store.doc.projects);
  return open.length === 1 ? open[0]! : null;
}

/** The agent that makes a change: its name and the one-sentence job it was given (FR-029). */
export function agentActor(input: Record<string, unknown>): Actor {
  const name = typeof input.agent === "string" ? input.agent.trim() : "";
  const brief = typeof input.brief === "string" ? input.brief.trim() : "";
  if (name === "") throw invalid("agent is required: give the name of the agent that makes the change.", "agent");
  if (brief === "") throw invalid("brief is required: give the job you were given in one sentence.", "brief");
  if (name.length > MAX_AGENT) throw invalid(`agent must be at most ${MAX_AGENT} characters.`, "agent");
  return { kind: "agent", name, brief: brief.slice(0, MAX_BRIEF) };
}

/** The caller of a read tool. Reads are not recorded, so the name does not matter. */
export const READER: Actor = { kind: "agent", name: "reader" };

/**
 * Runs one read command through the runner and returns its data. A mistake in the input is
 * reported at the field of the tool (`ids[1]`), not at the command inside it (`commands[0].args.ids[1]`).
 */
export async function readVia(deps: ToolDeps, scope: string, command: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  try {
    const out = await deps.runner.run({ actor: READER, scope, commands: [{ command, args }] });
    return (out.results[0]!.data ?? {}) as Record<string, unknown>;
  } catch (error) {
    if (error instanceof CommandError && error.path?.startsWith("commands[0].args.")) {
      throw new CommandError({ code: error.code, message: error.message, path: error.path.slice("commands[0].args.".length), validValues: error.validValues });
    }
    throw error;
  }
}
