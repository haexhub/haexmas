import { initGeometry } from "~/lib/geometry/clipperAdapter";
import { defineTool, type ToolDepsFn, type ToolHandlers } from "./context";
import { readVia, resolveProject } from "./session";

/** The checks of US5 (`app/lib/checks`); the geometry library is loaded first, because a tool can be called before a page was opened. */
export const createRunChecksTools = (deps: ToolDepsFn): ToolHandlers => ({
  run_checks: defineTool(async (input) => {
    const d = await deps();
    const project = await resolveProject(d, input.project);
    await initGeometry();
    return readVia(d, project, "checks.run", { project, ...(input.kinds !== undefined ? { kinds: input.kinds } : {}) });
  }),
});
