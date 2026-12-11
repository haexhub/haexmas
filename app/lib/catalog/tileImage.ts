import type { Doc } from "~/lib/document/types";
import { tilePicture } from "~/lib/render/tilePicture";
import { variantColors } from "./variantColors";

/**
 * The picture of a catalog part for a tile or the details: its stored preview in the first color
 * (with texture) of its first variant (spec 002, R8). `null` when there is no such picture, so the
 * caller draws the silhouette in text color as before. Catalog objects have none: the spec names
 * catalog parts, and a group of parts has no single color.
 */
export function tileImage(doc: Doc, itemId: string): string | null {
  const item = doc.catalogItems[itemId];
  if (!item || item.itemKind !== "part" || item.preview === "") return null;
  const first = Object.values(doc.catalogVariants)
    .filter((variant) => variant.itemId === itemId)
    .sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : 1))[0];
  const color = first ? variantColors(doc, first)[0] : undefined;
  return color ? tilePicture(item.preview, color.value, color.texture) : null;
}
