import type { Doc } from "~/lib/document/types";
import { renderPreview } from "./preview";

/** A thumbnail is one tile of the project list: it stays well below the size of a full preview. */
const THUMBNAIL_MAX_BYTES = 32 * 1024;

/**
 * The front view of a project as SVG text for a tile: the same drawing an agent gets from `get_preview`
 * (parts in the colors of their Fassung, layers back to front), without the size in millimetres, so the
 * tile decides how large it is. Empty when there is nothing to show.
 */
export function renderThumbnail(doc: Doc, projectId: string): string {
  try {
    const { svg, items } = renderPreview(doc, projectId, { maxBytes: THUMBNAIL_MAX_BYTES });
    if (items.length === 0) return "";
    return svg.replace(/ width="[^"]*mm" height="[^"]*mm"/, "");
  } catch {
    // Too large even when simplified: the tile shows its placeholder instead.
    return "";
  }
}
