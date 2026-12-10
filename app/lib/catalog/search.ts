import { invalid } from "~/lib/commands/errors";
import type { CatalogItem, CatalogVariant, Color, Doc, Herkunft, Kontur, VariantSource } from "~/lib/document/types";
import { fromMinor, lowestPrices, toMinor, type LowestPrice } from "./price";
import { tagKey } from "./tags";

/** Catalog search (contracts/tools.md, `search_catalog`). Works on the loaded catalog rows. */

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

export interface SearchQuery {
  /** Words that must all appear in the name or in a tag, ignoring case. */
  query?: string;
  /** Every one of these tags must be on the item. */
  tags?: string[];
  /** `part`, `object` or `plate`. */
  kind?: string;
  /** Id or name of a material one of the variants uses. */
  material?: string;
  /** Id or name of the color one of the variants has (its own or its material's). */
  color?: string;
  origin?: Herkunft["kind"];
  size?: { minWidth?: number; maxWidth?: number };
  /** The lowest price of one of the variants is at most this. */
  maxPrice?: { amount: number; currency: string };
  /** Return exactly these items, in full. */
  ids?: string[];
  limit?: number;
  offset?: number;
  depth?: "list" | "full";
}

export interface SourceView {
  id: string;
  name: string | null;
  url: string | null;
  orderNo: string | null;
  note: string | null;
  price: { amount: number; currency: string } | null;
}

export interface VariantView {
  id: string;
  material: { id: string; name: string; kind: string } | null;
  color: { id: string; name: string; value: string; transparency: Color["transparency"] } | null;
  size: { mode: "free" | "fixed"; min?: [number, number]; max?: [number, number]; sizes?: [number, number][] };
  lowestPrice: { amount: number; currency: string } | null;
  sources: number | SourceView[];
}

export interface ItemView {
  id: string;
  name: string;
  kind: CatalogItem["itemKind"];
  tags: string[];
  dimensions: { width: number; height: number };
  variants: VariantView[];
  origin: { kind: Herkunft["kind"]; source?: string; author?: string; license?: string; agent?: string; brief?: string };
  revision: number;
  contour?: Kontur | null;
  members?: { itemId: string; variantId: string; dx: number; dy: number; rotation: number; scaleX: number; scaleY: number; mirror: boolean; layerOffset: number; depthOffset: number }[];
}

export interface SearchResult {
  items: ItemView[];
  total: number;
  limit: number;
  offset: number;
}

interface Index {
  tags: Map<string, string[]>;
  variants: Map<string, CatalogVariant[]>;
  sources: Map<string, VariantSource[]>;
}

function group<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const k = key(row);
    const list = map.get(k);
    if (list) list.push(row);
    else map.set(k, [row]);
  }
  return map;
}

const byPosition = (a: { position: number; id: string }, b: { position: number; id: string }) => a.position - b.position || (a.id < b.id ? -1 : 1);

function buildIndex(doc: Doc): Index {
  const tags = new Map<string, string[]>();
  for (const [itemId, rows] of group(Object.values(doc.catalogItemTags), (t) => t.itemId)) {
    tags.set(itemId, rows.map((t) => t.tag).sort((a, b) => a.localeCompare(b)));
  }
  return {
    tags,
    variants: group(Object.values(doc.catalogVariants).sort(byPosition), (v) => v.itemId),
    sources: group(Object.values(doc.variantSources).sort(byPosition), (s) => s.variantId),
  };
}

const matchesRef = (needle: string, id: string, name: string): boolean => {
  const wanted = needle.trim().toLowerCase();
  return id.toLowerCase() === wanted || name.toLowerCase() === wanted;
};

function effectiveColor(doc: Doc, variant: CatalogVariant): Color | null {
  const own = variant.colorId ? doc.colors[variant.colorId] : undefined;
  if (own) return own;
  const material = variant.materialId ? doc.materials[variant.materialId] : undefined;
  return material ? (doc.colors[material.colorId] ?? null) : null;
}

function variantView(doc: Doc, variant: CatalogVariant, sources: VariantSource[], full: boolean): VariantView {
  const material = variant.materialId ? doc.materials[variant.materialId] : undefined;
  const color = effectiveColor(doc, variant);
  const lowest = lowestPrices(sources)[0];
  const view = (price: LowestPrice | undefined) => (price ? { amount: fromMinor(price.priceMinor, price.currency), currency: price.currency } : null);
  const size: VariantView["size"] = { mode: variant.sizeMode };
  if (variant.sizeMode === "fixed") size.sizes = variant.sizes;
  else {
    if (variant.sizeMinW !== null && variant.sizeMinH !== null) size.min = [variant.sizeMinW, variant.sizeMinH];
    if (variant.sizeMaxW !== null && variant.sizeMaxH !== null) size.max = [variant.sizeMaxW, variant.sizeMaxH];
  }
  return {
    id: variant.id,
    material: material ? { id: material.id, name: material.name, kind: material.kind } : null,
    color: color ? { id: color.id, name: color.name, value: color.value, transparency: color.transparency } : null,
    size,
    lowestPrice: view(lowest),
    sources: full
      ? sources.map((s) => ({
          id: s.id,
          name: s.name,
          url: s.url,
          orderNo: s.orderNo,
          note: s.note,
          price: s.priceMinor !== null && s.currency !== null ? { amount: fromMinor(s.priceMinor, s.currency), currency: s.currency } : null,
        }))
      : sources.length,
  };
}

function itemView(doc: Doc, item: CatalogItem, index: Index, full: boolean): ItemView {
  const origin: ItemView["origin"] = { kind: item.originKind };
  if (item.originSource) origin.source = item.originSource;
  if (item.originAuthor) origin.author = item.originAuthor;
  if (item.originLicense) origin.license = item.originLicense;
  if (item.originAgent) origin.agent = item.originAgent;
  if (item.originBrief) origin.brief = item.originBrief;
  const view: ItemView = {
    id: item.id,
    name: item.name,
    kind: item.itemKind,
    tags: index.tags.get(item.id) ?? [],
    dimensions: { width: item.width, height: item.height },
    variants: (index.variants.get(item.id) ?? []).map((v) => variantView(doc, v, index.sources.get(v.id) ?? [], full)),
    origin,
    revision: item.revision,
  };
  if (full) {
    view.contour = item.contour;
    if (item.itemKind === "object") {
      view.members = Object.values(doc.catalogObjectMembers)
        .filter((m) => m.objectId === item.id)
        .map(({ itemId, variantId, dx, dy, rotation, scaleX, scaleY, mirror, layerOffset, depthOffset }) => ({
          itemId, variantId, dx, dy, rotation, scaleX, scaleY, mirror, layerOffset, depthOffset,
        }));
    }
  }
  return view;
}

function matches(doc: Doc, item: CatalogItem, index: Index, q: SearchQuery): boolean {
  const tags = index.tags.get(item.id) ?? [];
  const tagKeys = tags.map(tagKey);
  if (q.query) {
    const haystack = [item.name.toLowerCase(), ...tagKeys];
    for (const word of q.query.toLowerCase().split(/\s+/).filter(Boolean)) {
      if (!haystack.some((text) => text.includes(word))) return false;
    }
  }
  if (q.tags && !q.tags.every((tag) => tagKeys.includes(tagKey(tag)))) return false;
  if (q.kind && q.kind !== item.itemKind && !(item.itemKind === "part" && q.kind === item.partKind)) return false;
  if (q.origin && q.origin !== item.originKind) return false;
  if (q.size?.minWidth !== undefined && item.width < q.size.minWidth) return false;
  if (q.size?.maxWidth !== undefined && item.width > q.size.maxWidth) return false;

  const variants = index.variants.get(item.id) ?? [];
  if (q.material) {
    const wanted = q.material;
    const found = variants.some((v) => {
      const material = v.materialId ? doc.materials[v.materialId] : undefined;
      return !!material && matchesRef(wanted, material.id, material.name);
    });
    if (!found) return false;
  }
  if (q.color) {
    const wanted = q.color;
    const found = variants.some((v) => {
      const color = effectiveColor(doc, v);
      return !!color && matchesRef(wanted, color.id, color.name);
    });
    if (!found) return false;
  }
  if (q.maxPrice) {
    const { amount, currency } = q.maxPrice;
    const limit = toMinor(amount, currency);
    const found = variants.some((v) =>
      lowestPrices(index.sources.get(v.id) ?? []).some((p) => p.currency === currency.toUpperCase() && p.priceMinor <= limit),
    );
    if (!found) return false;
  }
  return true;
}

export function searchCatalog(doc: Doc, q: SearchQuery = {}): SearchResult {
  const limit = q.limit ?? DEFAULT_LIMIT;
  const offset = q.offset ?? 0;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    throw invalid(`limit must be a whole number from 1 to ${MAX_LIMIT}, got ${limit}.`, "limit");
  }
  if (!Number.isInteger(offset) || offset < 0) throw invalid(`offset must be 0 or more, got ${offset}.`, "offset");
  const index = buildIndex(doc);

  if (q.ids) {
    const items = q.ids.flatMap((id) => (doc.catalogItems[id] ? [itemView(doc, doc.catalogItems[id], index, true)] : []));
    return { items, total: items.length, limit, offset: 0 };
  }

  const found = Object.values(doc.catalogItems)
    .filter((item) => matches(doc, item, index, q))
    .sort((a, b) => a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1));
  const full = q.depth === "full";
  return {
    items: found.slice(offset, offset + limit).map((item) => itemView(doc, item, index, full)),
    total: found.length,
    limit,
    offset,
  };
}
