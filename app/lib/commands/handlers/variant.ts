import { addVariantColor, assertColorFree, removeVariantColor, setVariantColors, variantColors } from "~/lib/catalog/variantColors";
import { addVariant, checkMaterialAndColor, colorList, sizeColumns, sizeSchema, sourceSchema, type SizeSpec, type SourceSpec } from "~/lib/catalog/variants";
import { removeRow } from "~/lib/document/rows";
import { invalid } from "../errors";
import type { CommandDef } from "../registry";
import type { Schema } from "../schema";
import { findItem, findVariant } from "./args";

/** Colors of a variant as a schema; shared with `catalog.create_part`. */
export const colorsSchema: Schema = {
  type: "array",
  description: "Ids of the colors the variant can be had in; the first one is used when none is chosen. Sizes and sources apply to all of them. Default: the color of the material.",
  items: { type: "string" },
};

const variantFields: Record<string, Schema> = {
  material: { type: "string", description: "Id of the material. Required for plate parts." },
  color: { type: "string", description: "Id of the one color the variant can be had in. The same as colors with one entry." },
  colors: colorsSchema,
  size: sizeSchema,
};

export const variantCommands: CommandDef[] = [
  {
    name: "variant.create",
    effect: "change",
    actors: "both",
    description: {
      de: "Legt eine Ausführung (Material, Farbe, Größe, Bezugsquellen) für ein Katalogteil an",
      en: "Creates a variant (material, color, size, sources) of a catalog part",
    },
    input: {
      type: "object",
      required: ["item"],
      properties: {
        item: { type: "string", description: "Id of the catalog part." },
        ...variantFields,
        sources: { type: "array", description: "Where to buy it, with prices.", items: sourceSchema },
      },
    },
    run(draft, args: { item: string; material?: string; color?: string; colors?: string[]; size?: SizeSpec; sources?: SourceSpec[] }, ctx) {
      const item = findItem(draft, args.item);
      if (item.itemKind !== "part") throw invalid("Variants belong to parts, not to objects.", "args.item");
      const ids = addVariant(draft, item.id, args, ctx);
      return { ids, summary: `Variant created for "${item.name}"${ids.length > 1 ? ` with ${ids.length - 1} sources` : ""}` };
    },
  },
  {
    name: "variant.update",
    effect: "change",
    actors: "both",
    description: {
      de: "Ändert Material, Farben oder Größenangabe einer Ausführung (Bezugsquellen über source.*)",
      en: "Changes material, colors or size of a variant (sources through source.*)",
    },
    input: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "Id of the variant." },
        ...variantFields,
        clearColor: { type: "boolean", description: "Go back to the color of the material: the same as colors with no entry." },
      },
    },
    run(draft, args: { id: string; material?: string; color?: string; colors?: string[]; size?: SizeSpec; clearColor?: boolean }) {
      const variant = findVariant(draft, args.id);
      if ((args.color !== undefined || args.colors !== undefined) && args.clearColor) {
        throw invalid("Use either color, colors or clearColor, not several.", "args.clearColor");
      }
      if (args.material === undefined && args.color === undefined && args.colors === undefined && args.size === undefined && !args.clearColor) {
        throw invalid("Give at least one field to change.", "args", [...Object.keys(variantFields), "clearColor"]);
      }
      checkMaterialAndColor(draft, args, false);
      const colors = args.clearColor ? [] : colorList(args);
      if (colors) {
        // A color an object still holds for a part of this variant must stay.
        for (const gone of variantColors(draft, variant).filter((c) => !colors.includes(c.id))) assertColorFree(draft, variant.id, gone.id, "args.colors");
        setVariantColors(draft, variant.id, colors);
      }
      if (args.material !== undefined) variant.materialId = args.material;
      if (args.size !== undefined) Object.assign(variant, sizeColumns(args.size, "args.size"));
      return { ids: [variant.id], summary: "Variant changed" };
    },
  },
  {
    name: "variant.add_color",
    effect: "change",
    actors: "both",
    description: {
      de: "Fügt einer Ausführung eine Farbe hinzu (hinten an); steht sie schon da, geschieht nichts",
      en: "Adds a color to a variant at the end; nothing happens when it is there already",
    },
    input: {
      type: "object",
      required: ["id", "color"],
      properties: {
        id: { type: "string", description: "Id of the variant." },
        color: { type: "string", description: "Id of the color." },
      },
    },
    run(draft, args: { id: string; color: string }) {
      const variant = findVariant(draft, args.id);
      if (!draft.colors[args.color]) throw invalid(`There is no color "${args.color}".`, "args.color", Object.keys(draft.colors));
      const added = addVariantColor(draft, variant.id, args.color);
      return { ids: [variant.id], summary: added ? `Color "${draft.colors[args.color]!.name}" added to the variant` : "The variant has this color already" };
    },
  },
  {
    name: "variant.remove_color",
    effect: "change",
    actors: "both",
    description: {
      de: "Nimmt eine Farbe von einer Ausführung; abgewiesen, solange ein Katalogobjekt sie festhält",
      en: "Takes a color off a variant; refused while a catalog object holds it",
    },
    input: {
      type: "object",
      required: ["id", "color"],
      properties: {
        id: { type: "string", description: "Id of the variant." },
        color: { type: "string", description: "Id of the color." },
      },
    },
    run(draft, args: { id: string; color: string }) {
      const variant = findVariant(draft, args.id);
      removeVariantColor(draft, variant.id, args.color);
      return { ids: [variant.id], summary: `Color "${draft.colors[args.color]?.name ?? args.color}" removed from the variant` };
    },
  },
  {
    name: "variant.delete",
    effect: "destructive",
    actors: "both",
    description: {
      de: "Löscht eine Ausführung mit ihren Bezugsquellen; Projekte behalten ihre Fassung",
      en: "Deletes a variant with its sources; projects keep their copy",
    },
    input: { type: "object", required: ["id"], properties: { id: { type: "string", description: "Id of the variant." } } },
    run(draft, args: { id: string }) {
      const variant = findVariant(draft, args.id);
      const sources = Object.values(draft.variantSources).filter((s) => s.variantId === variant.id);
      for (const source of sources) removeRow(draft.variantSources, source.id);
      for (const row of Object.values(draft.catalogVariantColors).filter((c) => c.variantId === variant.id)) removeRow(draft.catalogVariantColors, row.id);
      removeRow(draft.catalogVariants, variant.id);
      return { ids: [variant.id], summary: `Variant deleted with ${sources.length} sources` };
    },
  },
];
