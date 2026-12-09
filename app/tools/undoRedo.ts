import { invalid } from "~/lib/commands/errors";
import { defineTool, type ToolDepsFn, type ToolHandlers } from "./context";
import { READER, resolveProject } from "./session";

const MAX_STEPS = 20;

export const createUndoRedoTools = (deps: ToolDepsFn): ToolHandlers => ({
  undo_redo: defineTool(async (input) => {
    const action = input.action;
    if (action !== "undo" && action !== "redo") throw invalid(`action must be undo or redo, got ${String(action)}.`, "action", ["undo", "redo"]);
    const steps = input.steps === undefined ? 1 : input.steps;
    if (typeof steps !== "number" || !Number.isInteger(steps) || steps < 1 || steps > MAX_STEPS) {
      throw invalid(`steps must be a whole number from 1 to ${MAX_STEPS}.`, "steps");
    }
    const d = await deps();
    const project = await resolveProject(d, input.project);
    const out = await d.runner.run({
      actor: { ...READER, name: "agent" },
      scope: project,
      commands: [{ command: `history.${action}`, args: { steps } }],
    });
    const ids = new Set(out.results[0]!.ids);
    const entries = await d.history.list(out.scope);
    return {
      applied: entries
        .filter((e) => ids.has(e.id))
        .map((e) => ({ seq: e.seq, description: e.description, author: { kind: e.authorKind, name: e.authorName }, brief: e.brief })),
      summary: out.results[0]!.summary,
      canUndo: await d.history.canUndo(out.scope),
      canRedo: await d.history.canRedo(out.scope),
    };
  }),
});
