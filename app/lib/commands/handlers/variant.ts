import { addVariant, checkMaterialAndColor, sizeColumns, sizeSchema, sourceSchema, type SizeSpec, type SourceSpec } from "~/lib/catalog/variants";
import { removeRow } from "~/lib/document/rows";
import { invalid } from "../errors";
import type { CommandDef } from "../registry";
import type { Schema } from "../schema";
import { findItem, findVariant } from "./args";

const variantFields: Record<string, Schema> = {
  material: { type: "string", description: "Id of the material. Required for plate parts." },
  color: { type: "string", description: "Id of a color that replaces the material's color. Default: the material's color." },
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
    run(draft, args: { item: string; material?: string; color?: string; size?: SizeSpec; sources?: SourceSpec[] }, ctx) {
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
      de: "Ändert Material, Farbe oder Größenangabe einer Ausführung (Bezugsquellen über source.*)",
      en: "Changes material, color or size of a variant (sources through source.*)",
    },
    input: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "Id of the variant." },
        ...variantFields,
        clearColor: { type: "boolean", description: "Go back to the color of the material." },
      },
    },
    run(draft, args: { id: string; material?: string; color?: string; size?: SizeSpec; clearColor?: boolean }) {
      const variant = findVariant(draft, args.id);
      if (args.color !== undefined && args.clearColor) throw invalid("Use either color or clearColor, not both.", "args.clearColor");
      if (args.material === undefined && args.color === undefined && args.size === undefined && !args.clearColor) {
        throw invalid("Give at least one field to change.", "args", [...Object.keys(variantFields), "clearColor"]);
      }
      checkMaterialAndColor(draft, args, false);
      if (args.material !== undefined) variant.materialId = args.material;
      if (args.color !== undefined) variant.colorId = args.color;
      if (args.clearColor) variant.colorId = null;
      if (args.size !== undefined) Object.assign(variant, sizeColumns(args.size, "args.size"));
      return { ids: [variant.id], summary: "Variant changed" };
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
      removeRow(draft.catalogVariants, variant.id);
      return { ids: [variant.id], summary: `Variant deleted with ${sources.length} sources` };
    },
  },
];
