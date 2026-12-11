import { invalid } from "~/lib/commands/errors";
import { removeRow } from "~/lib/document/rows";
import type { CatalogItem, CatalogVariant, CatalogVariantColor, Color, Doc } from "~/lib/document/types";

/**
 * The colors a variant can be made or bought in (data-model.md, catalog_variant_colors). The list
 * lives in its own rows so two devices adding different colors merge instead of overwriting each
 * other. `catalog_variants.color_id` stays as a mirror of the first color: it is what a variant
 * without rows (made before colors came in lists) still says.
 */

/** Row id of a color of a variant. The same color added on two devices is one row. */
export const variantColorRowId = (variantId: string, colorId: string): string => `${variantId}:${colorId}`;

const byPosition = (a: CatalogVariantColor, b: CatalogVariantColor) => a.position - b.position || (a.id < b.id ? -1 : 1);

/** The rows of a variant in order, including those whose color is gone. */
function rowsOf(doc: Doc, variantId: string): CatalogVariantColor[] {
  return Object.values(doc.catalogVariantColors)
    .filter((row) => row.variantId === variantId)
    .sort(byPosition);
}

/**
 * The colors a variant names itself, in order: its color rows, or (without any, or when all of
 * them are deleted) the color the variant itself has. Empty when it takes the color of its material.
 */
export function ownVariantColors(doc: Doc, variant: Pick<CatalogVariant, "id" | "colorId">): Color[] {
  const listed = rowsOf(doc, variant.id).flatMap((row) => (doc.colors[row.colorId] ? [doc.colors[row.colorId]!] : []));
  if (listed.length > 0) return listed;
  const own = variant.colorId ? doc.colors[variant.colorId] : undefined;
  return own ? [own] : [];
}

/**
 * The colors of a variant, first the one that is chosen without a say. A variant that names none
 * takes the color of its material, so variants from before the list behave as they did.
 */
export function variantColors(doc: Doc, variant: Pick<CatalogVariant, "id" | "colorId" | "materialId">): Color[] {
  const own = ownVariantColors(doc, variant);
  if (own.length > 0) return own;
  const material = variant.materialId ? doc.materials[variant.materialId] : undefined;
  const fallback = material ? doc.colors[material.colorId] : undefined;
  return fallback ? [fallback] : [];
}

/** Replaces the list. One row per color, the order counts; the mirror follows the first color. */
export function setVariantColors(draft: Doc, variantId: string, colorIds: readonly string[]): void {
  for (const row of rowsOf(draft, variantId)) removeRow(draft.catalogVariantColors, row.id);
  const unique = [...new Set(colorIds)];
  unique.forEach((colorId, position) => {
    const id = variantColorRowId(variantId, colorId);
    draft.catalogVariantColors[id] = { id, variantId, colorId, position };
  });
  const variant = draft.catalogVariants[variantId];
  if (variant) variant.colorId = unique[0] ?? null;
}

/** Appends a color. Nothing happens when the variant has it already. Returns whether a row was added. */
export function addVariantColor(draft: Doc, variantId: string, colorId: string): boolean {
  const id = variantColorRowId(variantId, colorId);
  if (draft.catalogVariantColors[id]) return false;
  const rows = rowsOf(draft, variantId);
  // A variant from before the list still names its color in `color_id`: it becomes the first entry.
  const variant = draft.catalogVariants[variantId];
  if (rows.length === 0 && variant?.colorId && variant.colorId !== colorId) {
    const own = variantColorRowId(variantId, variant.colorId);
    draft.catalogVariantColors[own] = { id: own, variantId, colorId: variant.colorId, position: 0 };
    rows.push(draft.catalogVariantColors[own]!);
  }
  const position = rows.length === 0 ? 0 : Math.max(...rows.map((row) => row.position)) + 1;
  draft.catalogVariantColors[id] = { id, variantId, colorId, position };
  if (variant && rows.length === 0) variant.colorId = colorId;
  return true;
}

/** The catalog objects that hold `colorId` for a part of this variant (explicitly, or as the first color). */
function objectsHolding(doc: Doc, variant: CatalogVariant, colorId: string): CatalogItem[] {
  const first = variantColors(doc, variant)[0]?.id;
  const ids = new Set(
    Object.values(doc.catalogObjectMembers)
      .filter((m) => m.variantId === variant.id && (m.colorId ?? first) === colorId)
      .map((m) => m.objectId),
  );
  return [...ids].flatMap((id) => (doc.catalogItems[id] ? [doc.catalogItems[id]!] : []));
}

/** Throws `invalid_input` naming the objects while a catalog object holds `colorId` for a part of this variant. */
export function assertColorFree(doc: Doc, variantId: string, colorId: string, path = "args.color"): void {
  const variant = doc.catalogVariants[variantId];
  if (!variant) return;
  const holding = objectsHolding(doc, variant, colorId);
  if (holding.length === 0) return;
  const many = holding.length > 1;
  throw invalid(
    `The color "${doc.colors[colorId]?.name ?? colorId}" is used by the catalog object${many ? "s" : ""} ${holding.map((o) => `"${o.name}"`).join(", ")}. Change ${many ? "them" : "it"} first.`,
    path,
  );
}

/**
 * Takes a color off a variant. Refused while a catalog object holds it for a part of this variant:
 * the object would have no color to draw. The mirror follows the first color that is left.
 */
export function removeVariantColor(draft: Doc, variantId: string, colorId: string, path = "args.color"): void {
  const variant = draft.catalogVariants[variantId];
  if (!variant) throw invalid(`There is no variant "${variantId}".`, "args.id");
  const row = draft.catalogVariantColors[variantColorRowId(variantId, colorId)];
  const onlyMirror = rowsOf(draft, variantId).length === 0 && variant.colorId === colorId;
  if (!row && !onlyMirror) {
    throw invalid(`The variant does not have the color "${colorId}".`, path, variantColors(draft, variant).map((c) => c.id));
  }
  assertColorFree(draft, variantId, colorId, path);
  if (row) removeRow(draft.catalogVariantColors, row.id);
  variant.colorId = rowsOf(draft, variantId)[0]?.colorId ?? null;
}

/** The catalog items with a variant that can be had in this color, also through its material. */
export function colorUsers(doc: Doc, colorId: string): CatalogItem[] {
  const ids = new Set<string>();
  for (const variant of Object.values(doc.catalogVariants)) {
    if (variantColors(doc, variant).some((c) => c.id === colorId)) ids.add(variant.itemId);
  }
  return [...ids].flatMap((id) => (doc.catalogItems[id] ? [doc.catalogItems[id]!] : []));
}

/**
 * The catalog items whose variants take the color of this material: variants that name no color of
 * their own. Their picture changes when the color of the material does.
 */
export function materialUsers(doc: Doc, materialId: string): CatalogItem[] {
  const ids = new Set<string>();
  for (const variant of Object.values(doc.catalogVariants)) {
    if (variant.materialId === materialId && ownVariantColors(doc, variant).length === 0) ids.add(variant.itemId);
  }
  return [...ids].flatMap((id) => (doc.catalogItems[id] ? [doc.catalogItems[id]!] : []));
}

/** Raises the revision of each item once, so parts placed from them offer a refresh (FR-016). */
export function raiseRevisions(items: readonly CatalogItem[]): void {
  for (const item of items) item.revision += 1;
}
