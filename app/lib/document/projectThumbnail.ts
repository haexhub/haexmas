import { renderThumbnail } from "~/lib/render/thumbnail";
import { DocumentStore, type DocStorage } from "./store";

/**
 * The thumbnail of one project, read from the database on its own: a store of its own loads just this
 * project (no catalog), so the open document is left alone and the list stays cheap until a tile asks.
 */
export async function projectThumbnail(storage: DocStorage, id: string): Promise<string> {
  const store = new DocumentStore(storage);
  if (!(await store.loadProject(id))) return "";
  return renderThumbnail(store.doc, id);
}
