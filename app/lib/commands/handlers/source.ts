import { newSource, priceColumns, sourceFields, type PriceSpec, type SourceSpec } from "~/lib/catalog/variants";
import { removeRow } from "~/lib/document/rows";
import { invalid } from "../errors";
import type { CommandDef } from "../registry";
import { findSource, findVariant } from "./args";

const TEXT_FIELDS = ["name", "url", "orderNo", "note"] as const;

export const sourceCommands: CommandDef[] = [
  {
    name: "source.add",
    effect: "change",
    actors: "both",
    description: { de: "Fügt einer Ausführung eine Bezugsquelle hinzu", en: "Adds a source to a variant" },
    input: {
      type: "object",
      required: ["variant"],
      properties: { variant: { type: "string", description: "Id of the variant." }, ...sourceFields },
    },
    run(draft, args: { variant: string } & SourceSpec, ctx) {
      const variant = findVariant(draft, args.variant, "variant");
      const position = Object.values(draft.variantSources).filter((s) => s.variantId === variant.id).length;
      const id = ctx.newId();
      draft.variantSources[id] = newSource(variant.id, position, args, id, "args");
      return { ids: [id], summary: "Source added" };
    },
  },
  {
    name: "source.update",
    effect: "change",
    actors: "both",
    description: {
      de: "Ändert eine Bezugsquelle; ein leerer Text löscht das Feld",
      en: "Changes a source; an empty text clears the field",
    },
    input: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "Id of the source." },
        ...sourceFields,
        clearPrice: { type: "boolean", description: "Remove the price." },
      },
    },
    run(draft, args: { id: string; clearPrice?: boolean } & SourceSpec) {
      const source = findSource(draft, args.id);
      if (args.price !== undefined && args.clearPrice) throw invalid("Use either price or clearPrice, not both.", "args.clearPrice");
      const given = [...TEXT_FIELDS.filter((f) => args[f] !== undefined), ...(args.price !== undefined || args.clearPrice ? ["price"] : [])];
      if (given.length === 0) throw invalid("Give at least one field to change.", "args", [...Object.keys(sourceFields), "clearPrice"]);
      for (const field of TEXT_FIELDS) {
        const value = args[field]?.trim();
        if (args[field] !== undefined) source[field] = value ? value : null;
      }
      if (args.price !== undefined) Object.assign(source, priceColumns(args.price as PriceSpec, "args"));
      if (args.clearPrice) Object.assign(source, priceColumns(undefined, "args"));
      return { ids: [source.id], summary: `Source changed: ${given.join(", ")}` };
    },
  },
  {
    name: "source.delete",
    effect: "destructive",
    actors: "both",
    description: { de: "Löscht eine Bezugsquelle", en: "Deletes a source" },
    input: { type: "object", required: ["id"], properties: { id: { type: "string", description: "Id of the source." } } },
    run(draft, args: { id: string }) {
      const source = findSource(draft, args.id);
      removeRow(draft.variantSources, source.id);
      return { ids: [source.id], summary: "Source deleted" };
    },
  },
];
