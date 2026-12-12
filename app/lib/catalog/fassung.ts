import { invalid } from "~/lib/commands/errors";
import type { CatalogItem, CatalogVariant, Doc, Fassung, FassungSize, Kontur, Part } from "~/lib/document/types";
import { variantColors } from "./variantColors";

/**
 * The Fassung of a part (data-model.md): an immutable copy of contour, material, color and size
 * taken from the chosen variant when the part is placed or refreshed. Price and sources are not
 * copied. Later changes in the catalog do not reach the project until the part is refreshed (FR-025).
 */

function sizeOf(variant: CatalogVariant): FassungSize {
  if (variant.sizeMode === "fixed") return { mode: "fixed", sizes: variant.sizes.map(([w, h]): [number, number] => [w, h]) };
  const size: FassungSize = { mode: "free" };
  if (variant.sizeMinW !== null && variant.sizeMinH !== null) size.min = { w: variant.sizeMinW, h: variant.sizeMinH };
  if (variant.sizeMaxW !== null && variant.sizeMaxH !== null) size.max = { w: variant.sizeMaxW, h: variant.sizeMaxH };
  return size;
}

/** A plain copy: `structuredClone` cannot copy an Immer draft. */
const cloneKontur = (kontur: Kontur): Kontur => ({
  rings: kontur.rings.map((ring) => ({ points: ring.points.map(([x, y]): [number, number] => [x, y]) })),
});

/**
 * The copy for a part of `item` in `variant`. Without `colorId` the first color of the variant is
 * taken; with it, the color must be one of the variant. Throws `invalid_input` with the cause when
 * the catalog cannot give a copy.
 */
export function makeFassung(doc: Doc, item: CatalogItem, variant: CatalogVariant, colorId?: string): Fassung {
  if (item.itemKind !== "part" || !item.contour) throw invalid(`"${item.name}" is not a catalog part with a contour.`, "args.item");
  const material = variant.materialId ? doc.materials[variant.materialId] : undefined;
  if (!material) throw invalid(`The variant of "${item.name}" has no material. Give it one first.`, "args.variant");
  const offered = variantColors(doc, variant);
  const color = colorId === undefined ? offered[0] : offered.find((c) => c.id === colorId);
  if (!color) {
    if (colorId !== undefined) {
      throw invalid(`The variant of "${item.name}" cannot be had in the color "${colorId}".`, "args.color", offered.map((c) => c.id));
    }
    throw invalid(`The color of the variant of "${item.name}" does not exist any more. Choose another.`, "args.variant");
  }
  return {
    contour: cloneKontur(item.contour),
    material: {
      id: material.id,
      name: material.name,
      kind: material.kind,
      thickness: material.defaultThickness,
      ...(material.sheetWidth !== null && material.sheetHeight !== null ? { sheet: { width: material.sheetWidth, height: material.sheetHeight } } : {}),
      ...(material.minWeb !== null ? { minWeb: material.minWeb } : {}),
    },
    color: { id: color.id, name: color.name, value: color.value, transparency: color.transparency, ...(color.texture ? { texture: color.texture } : {}) },
    size: sizeOf(variant),
  };
}

/** The color a part keeps when its variant changes or is refreshed: its own if the variant still offers it, else none (the first one is taken). */
export const keptColor = (doc: Doc, variant: CatalogVariant, colorId: string): string | undefined =>
  variantColors(doc, variant).some((c) => c.id === colorId) ? colorId : undefined;

/** How a part relates to its catalog entry. */
export type CatalogState = "current" | "newer" | "deleted";

export function catalogState(doc: Doc, part: Pick<Part, "catalogItemId" | "catalogRevision">): CatalogState {
  const item = doc.catalogItems[part.catalogItemId];
  if (!item) return "deleted";
  return item.revision > part.catalogRevision ? "newer" : "current";
}
