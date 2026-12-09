import { searchCatalog, type SearchQuery } from "~/lib/catalog/search";
import { defineTool, type ToolDepsFn, type ToolHandlers } from "./context";

export const createSearchCatalogTools = (deps: ToolDepsFn): ToolHandlers => ({
  search_catalog: defineTool(async (input) => {
    const { store } = await deps();
    // The catalog is in memory once the extension has started; the search never touches the database.
    const result = searchCatalog(store.doc, input as SearchQuery);
    return { ...result };
  }),
});
