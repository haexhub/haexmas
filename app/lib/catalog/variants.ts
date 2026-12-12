import type { CommandContext } from "~/lib/commands/registry";
import { invalid } from "~/lib/commands/errors";
import type { Schema } from "~/lib/commands/schema";
import type { CatalogVariant, Doc, VariantSource } from "~/lib/document/types";
import { toMinor } from "./price";
import { setVariantColors } from "./variantColors";

/**
 * Building variants and sources from command arguments, shared by `variant.create`,
 * `variant.update`, `source.*` and `catalog.create_part` (rules in data-model.md, catalog_variants
 * and variant_sources). Errors name the argument path below `args`.
 */

export type SizeSpec = {
  mode: "free" | "fixed";
  min?: { width: number; height: number };
  max?: { width: number; height: number };
  sizes?: number[][];
};

export type PriceSpec = {
  amount: number;
  currency: string;
};

export type SourceSpec = {
  name?: string;
  url?: string;
  orderNo?: string;
  note?: string;
  price?: PriceSpec;
};

export type VariantSpec = {
  material?: string;
  /** One color; the same as `colors: [color]`. */
  color?: string;
  /** All colors the variant can be had in, the first one is the default. */
  colors?: string[];
  size?: SizeSpec;
  sources?: SourceSpec[];
};

const dimension = (description: string): Schema => ({
  type: "object",
  description,
  required: ["width", "height"],
  properties: {
    width: { type: "number", description: "Width in mm, greater than 0." },
    height: { type: "number", description: "Height in mm, greater than 0." },
  },
});

export const sizeSchema: Schema = {
  type: "object",
  description:
    "Which sizes this variant can be made in. mode free: any size, optionally within min and max. mode fixed: only the listed sizes.",
  required: ["mode"],
  properties: {
    mode: { type: "string", enum: ["free", "fixed"], description: "free or fixed." },
    min: dimension("Smallest size, only with mode free."),
    max: dimension("Largest size, only with mode free."),
    sizes: {
      type: "array",
      description: "Only with mode fixed, at least one: [width, height] in mm.",
      items: { type: "array", items: { type: "number" } },
    },
  },
};

export const sourceFields: Record<string, Schema> = {
  name: { type: "string", description: "Shop or manufacturer." },
  url: { type: "string", description: "Link to the offer. It is shown, never fetched." },
  orderNo: { type: "string", description: "Order number." },
  note: { type: "string", description: "Free note." },
  price: {
    type: "object",
    description: "Price per piece in the usual unit of the currency, for example 1.20 EUR.",
    required: ["amount", "currency"],
    properties: {
      amount: { type: "number", description: "Not negative." },
      currency: { type: "string", description: "Currency code such as EUR." },
    },
  },
};

export const sourceSchema: Schema = { type: "object", properties: sourceFields };

const present = (value: string | undefined): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

export function sizeColumns(size: SizeSpec, path: string) {
  const where = (field: string) => `${path}.${field}`;
  const positive = (value: number, field: string) => {
    if (!(value > 0)) throw invalid(`${field} must be greater than 0, got ${value}.`, where(field));
    return value;
  };
  if (size.mode === "fixed") {
    if (size.min || size.max) throw invalid("min and max belong to mode free, not to fixed.", where(size.min ? "min" : "max"));
    if (!size.sizes || size.sizes.length === 0) {
      throw invalid("mode fixed needs at least one size in sizes, as [width, height].", where("sizes"));
    }
    const sizes = size.sizes.map((entry, index) => {
      if (entry.length !== 2) throw invalid(`sizes[${index}] must be [width, height].`, where(`sizes[${index}]`));
      positive(entry[0]!, `sizes[${index}][0]`);
      positive(entry[1]!, `sizes[${index}][1]`);
      return [entry[0]!, entry[1]!] as [number, number];
    });
    return { sizeMode: "fixed" as const, sizeMinW: null, sizeMinH: null, sizeMaxW: null, sizeMaxH: null, sizes };
  }
  if (size.sizes && size.sizes.length > 0) throw invalid("sizes belong to mode fixed, not to free.", where("sizes"));
  const min = size.min ? { w: positive(size.min.width, "min.width"), h: positive(size.min.height, "min.height") } : null;
  const max = size.max ? { w: positive(size.max.width, "max.width"), h: positive(size.max.height, "max.height") } : null;
  if (min && max && (min.w > max.w || min.h > max.h)) throw invalid("min must not be larger than max.", where("min"));
  return {
    sizeMode: "free" as const,
    sizeMinW: min?.w ?? null,
    sizeMinH: min?.h ?? null,
    sizeMaxW: max?.w ?? null,
    sizeMaxH: max?.h ?? null,
    sizes: [] as [number, number][],
  };
}

/** The price columns, or an error. Both columns are null without a price. */
export function priceColumns(price: PriceSpec | undefined, path: string) {
  if (!price) return { priceMinor: null, currency: null };
  if (!(price.amount >= 0)) throw invalid(`amount must not be negative, got ${price.amount}.`, `${path}.price.amount`);
  const currency = price.currency.trim().toUpperCase();
  if (!currency) throw invalid("currency must not be empty.", `${path}.price.currency`);
  return { priceMinor: toMinor(price.amount, currency), currency };
}

export function newSource(variantId: string, position: number, spec: SourceSpec, id: string, path: string): VariantSource {
  return {
    id,
    variantId,
    position,
    name: present(spec.name),
    url: present(spec.url),
    orderNo: present(spec.orderNo),
    note: present(spec.note),
    ...priceColumns(spec.price, path),
  };
}

/** The colors a spec names, without duplicates; `undefined` when it names none. `color` and `colors` together are an error. */
export function colorList(spec: Pick<VariantSpec, "color" | "colors">, path = "args"): string[] | undefined {
  if (spec.color !== undefined && spec.colors !== undefined) throw invalid("Use either color or colors, not both.", `${path}.color`);
  const list = spec.colors ?? (spec.color !== undefined ? [spec.color] : undefined);
  return list ? [...new Set(list)] : undefined;
}

/** Checks that material and every color exist; a plate part needs a material. */
export function checkMaterialAndColor(draft: Doc, spec: Pick<VariantSpec, "material" | "color" | "colors">, needsMaterial: boolean, path = "args"): void {
  if (spec.material !== undefined && !draft.materials[spec.material]) {
    throw invalid(`There is no material "${spec.material}".`, `${path}.material`, Object.keys(draft.materials));
  }
  const colors = colorList(spec, path);
  colors?.forEach((id, index) => {
    if (!draft.colors[id]) throw invalid(`There is no color "${id}".`, spec.colors ? `${path}.colors[${index}]` : `${path}.color`, Object.keys(draft.colors));
  });
  if (needsMaterial && spec.material === undefined) {
    throw invalid("A plate part needs a material in every variant.", `${path}.material`, Object.keys(draft.materials));
  }
}

/** Adds a variant with its sources to the draft and returns the ids it created, variant first. */
export function addVariant(draft: Doc, itemId: string, spec: VariantSpec, ctx: CommandContext, argPath = "args"): string[] {
  const item = draft.catalogItems[itemId]!;
  checkMaterialAndColor(draft, spec, item.partKind === "plate", argPath);
  const columns = sizeColumns(spec.size ?? { mode: "free" }, `${argPath}.size`);
  const position = Object.values(draft.catalogVariants).filter((v) => v.itemId === itemId).length;
  const id = ctx.newId();
  const variant: CatalogVariant = {
    id,
    itemId,
    position,
    materialId: spec.material ?? null,
    colorId: null,
    ...columns,
  };
  draft.catalogVariants[id] = variant;
  setVariantColors(draft, id, colorList(spec, argPath) ?? []);
  const ids = [id];
  (spec.sources ?? []).forEach((source, index) => {
    const sourceId = ctx.newId();
    draft.variantSources[sourceId] = newSource(id, index, source, sourceId, `${argPath}.sources[${index}]`);
    ids.push(sourceId);
  });
  return ids;
}
