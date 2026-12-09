import { listProjects } from "~/lib/document/projectList";
import { defineTool, type ToolDepsFn, type ToolHandlers } from "./context";

export const createListProjectsTools = (deps: ToolDepsFn): ToolHandlers => ({
  list_projects: defineTool(async () => {
    const { store } = await deps();
    return { projects: await listProjects(store.storage) };
  }),
});
