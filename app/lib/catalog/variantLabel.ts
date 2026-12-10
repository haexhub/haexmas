import type { CatalogVariant, Doc } from "~/lib/document/types";
import { variantColors } from "./variantColors";

/**
 * How a variant is named in a list: its material, and with several colors their number (the color
 * has a field or an entry of its own). `colorsText` writes "3 colors" in the language of the user.
 */
export function variantLabel(doc: Doc, variant: CatalogVariant, colorsText: (count: number) => string): string {
  const material = variant.materialId ? doc.materials[variant.materialId]?.name : undefined;
  const count = variantColors(doc, variant).length;
  return [material, count > 1 ? colorsText(count) : null].filter(Boolean).join(" · ") || variant.id;
}
