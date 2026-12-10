import { listMaterials, partsPerMaterial } from "~/lib/catalog/materialList";
import { searchCatalog, type SearchQuery } from "~/lib/catalog/search";
import { defineTool, type ToolDepsFn, type ToolHandlers } from "./context";

export const createSearchCatalogTools = (deps: ToolDepsFn): ToolHandlers => ({
  search_catalog: defineTool(async (input) => {
    const { store } = await deps();
    // The catalog is in memory once the extension has started, so the search does not touch the database.
    const result = searchCatalog(store.doc, input as SearchQuery);
    // Only the count of parts per material comes from the database: it spans projects that are not open.
    const materials = listMaterials(store.doc, await partsPerMaterial(store.storage));
    return { ...result, materials };
  }),
});
