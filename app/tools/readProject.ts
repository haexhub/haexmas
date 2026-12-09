import { defineTool, type ToolDepsFn, type ToolHandlers } from "./context";
import { readVia, resolveProject } from "./session";

export const createReadProjectTools = (deps: ToolDepsFn): ToolHandlers => ({
  read_project: defineTool(async (input) => {
    const d = await deps();
    const project = await resolveProject(d, input.project);
    const args = { project, depth: input.depth, ids: input.ids, limit: input.limit, offset: input.offset };
    return readVia(d, project, "project.read", Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined)));
  }),
});
