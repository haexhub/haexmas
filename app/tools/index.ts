import { createApplyCommandsTools } from "./applyCommands";
import type { ToolDepsFn, ToolHandlers, ToolRegistrar } from "./context";
import { createDeleteItemsTools } from "./deleteItems";
import { createDescribeCommandsTools } from "./describeCommands";
import { createGetPreviewTools } from "./getPreview";
import { createListProjectsTools } from "./listProjects";
import { createReadProjectTools } from "./readProject";
import { createRunChecksTools } from "./runChecks";
import { createSearchCatalogTools } from "./searchCatalog";
import { createUndoRedoTools } from "./undoRedo";

/**
 * The handlers of every tool haex-mas offers the agent, by the name the manifest declares them
 * under (`haextension/manifest.json`, `tools`). `manifest.test.ts` keeps both lists equal.
 */
export const createTools = (deps: ToolDepsFn): ToolHandlers => ({
  ...createListProjectsTools(deps),
  ...createReadProjectTools(deps),
  ...createSearchCatalogTools(deps),
  ...createGetPreviewTools(deps),
  ...createRunChecksTools(deps),
  ...createDescribeCommandsTools(deps),
  ...createApplyCommandsTools(deps),
  ...createUndoRedoTools(deps),
  ...createDeleteItemsTools(deps),
});

/** Registers every handler with the vault (`client.tools.register`). Returns one function that removes them all. */
export function registerTools(registrar: ToolRegistrar, handlers: ToolHandlers): () => void {
  const removers = Object.entries(handlers).map(([name, handler]) => registrar.register(name, handler));
  return () => removers.forEach((remove) => remove());
}
