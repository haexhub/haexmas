import type { CatalogVariant, Doc } from "~/lib/document/types";
import { variantColors } from "./variantColors";

/**
 * What narrows the variants of one catalog part in the details (view only, nothing is saved):
 * a part can have dozens of variants, one for each material, color and shop. `null` means no limit.
 */
export interface VariantFilter {
  material: string | null;
  color: string | null;
  size: "free" | "fixed" | null;
  /** A shop name, compared ignoring case and surrounding spaces. */
  shop: string | null;
}

export const noFilter = (): VariantFilter => ({ material: null, color: null, size: null, shop: null });
export const isFiltering = (filter: VariantFilter): boolean => Object.values(filter).some((value) => value !== null);

const shopKey = (name: string): string => name.trim().toLowerCase();

function shopsOf(doc: Doc, variantId: string): string[] {
  return Object.values(doc.variantSources)
    .filter((source) => source.variantId === variantId && source.name !== null && source.name.trim() !== "")
    .map((source) => source.name!.trim());
}

/** The variants that fit every given limit, in the order they came. */
export function filterVariants(doc: Doc, variants: readonly CatalogVariant[], filter: VariantFilter): CatalogVariant[] {
  const shop = filter.shop === null ? null : shopKey(filter.shop);
  return variants.filter(
    (variant) =>
      (filter.material === null || variant.materialId === filter.material) &&
      (filter.color === null || variantColors(doc, variant).some((color) => color.id === filter.color)) &&
      (filter.size === null || variant.sizeMode === filter.size) &&
      (shop === null || shopsOf(doc, variant.id).some((name) => shopKey(name) === shop)),
  );
}

export interface FilterChoices {
  materials: { id: string; name: string }[];
  colors: { id: string; name: string }[];
  shops: string[];
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

/** The values a filter can take for these variants: only what at least one of them has, so no choice leads to an empty list. */
export function filterChoices(doc: Doc, variants: readonly CatalogVariant[]): FilterChoices {
  const materials = new Map<string, { id: string; name: string }>();
  const colors = new Map<string, { id: string; name: string }>();
  const shops = new Map<string, string>();
  for (const variant of variants) {
    const material = variant.materialId ? doc.materials[variant.materialId] : undefined;
    if (material) materials.set(material.id, { id: material.id, name: material.name });
    for (const color of variantColors(doc, variant)) colors.set(color.id, { id: color.id, name: color.name });
    for (const name of shopsOf(doc, variant.id)) if (!shops.has(shopKey(name))) shops.set(shopKey(name), name);
  }
  return {
    materials: [...materials.values()].sort(byName),
    colors: [...colors.values()].sort(byName),
    shops: [...shops.values()].sort((a, b) => a.localeCompare(b)),
  };
}
