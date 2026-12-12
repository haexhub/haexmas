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

const MAX_COLOR_NAMES = 3;

/**
 * How a variant is named in the list to choose from: its number, material, the names of its colors
 * (the first few, then "+N") and the kind of size. Enough to tell dozens of variants apart.
 * `sizeText` is the kind of size in the language of the user.
 */
export function variantOptionLabel(doc: Doc, variant: CatalogVariant, index: number, sizeText: string): string {
  const material = variant.materialId ? doc.materials[variant.materialId]?.name : undefined;
  const names = variantColors(doc, variant).map((color) => color.name);
  const colors = names.length > MAX_COLOR_NAMES ? `${names.slice(0, MAX_COLOR_NAMES).join(", ")} +${names.length - MAX_COLOR_NAMES}` : names.join(", ");
  return [String(index + 1), material, colors, sizeText].filter((part) => part && part !== "").join(" · ");
}
