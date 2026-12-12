import { materialUsers, raiseRevisions } from "~/lib/catalog/variantColors";
import { removeRow } from "~/lib/document/rows";
import { invalid } from "../errors";
import type { CommandDef } from "../registry";
import type { Schema } from "../schema";
import { findColor, findMaterial, inUse, positive, text, checkedThickness } from "./args";

const sheetSchema: Schema = {
  type: "object",
  description: "Format of one sheet in mm.",
  required: ["width", "height"],
  properties: {
    width: { type: "number", description: "Width in mm, greater than 0." },
    height: { type: "number", description: "Height in mm, greater than 0." },
  },
};

const fields = {
  name: { type: "string", description: "Name, not empty." },
  kind: { type: "string", description: "Kind in the user's words, for example Sperrholz, Acryl, Filz." },
  color: { type: "string", description: "Id of the color the material has by default." },
  defaultThickness: { type: "number", description: "Plate thickness in mm, greater than 0 and at most 100." },
  sheet: sheetSchema,
  minWeb: { type: "number", description: "Minimum web width in mm for this material, greater than 0." },
} as const satisfies Record<string, Schema>;

type Fields = {
  name?: string;
  kind?: string;
  color?: string;
  defaultThickness?: number;
  sheet?: { width: number; height: number };
  minWeb?: number;
};

export const materialCommands: CommandDef[] = [
  {
    name: "material.create",
    effect: "change",
    actors: "both",
    description: { de: "Legt ein Material im Katalog an", en: "Creates a material in the catalog" },
    input: { type: "object", required: ["name", "kind", "color", "defaultThickness"], properties: fields },
    run(draft, args: Fields & { name: string; kind: string; color: string; defaultThickness: number }, ctx) {
      const color = findColor(draft, args.color, "color");
      const id = ctx.newId();
      draft.materials[id] = {
        id,
        name: text(args.name, "name"),
        kind: text(args.kind, "kind"),
        colorId: color.id,
        defaultThickness: checkedThickness(args.defaultThickness, "defaultThickness"),
        sheetWidth: args.sheet ? positive(args.sheet.width, "sheet.width") : null,
        sheetHeight: args.sheet ? positive(args.sheet.height, "sheet.height") : null,
        minWeb: args.minWeb === undefined ? null : positive(args.minWeb, "minWeb"),
      };
      return { ids: [id], summary: `Material "${draft.materials[id]!.name}" created` };
    },
  },
  {
    name: "material.update",
    effect: "change",
    actors: "both",
    description: { de: "Ändert ein Material", en: "Changes a material" },
    input: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "Id of the material." },
        ...fields,
        clearSheet: { type: "boolean", description: "Remove the sheet format." },
        clearMinWeb: { type: "boolean", description: "Remove the material's own minimum web width." },
      },
    },
    run(draft, args: Fields & { id: string; clearSheet?: boolean; clearMinWeb?: boolean }) {
      const material = findMaterial(draft, args.id);
      const changed: string[] = [];
      if (args.name !== undefined) {
        material.name = text(args.name, "name");
        changed.push("name");
      }
      if (args.kind !== undefined) {
        material.kind = text(args.kind, "kind");
        changed.push("kind");
      }
      if (args.color !== undefined) {
        const next = findColor(draft, args.color, "color").id;
        // The variants that take the color of the material look different now: they offer a refresh.
        if (next !== material.colorId) raiseRevisions(materialUsers(draft, material.id));
        material.colorId = next;
        changed.push("color");
      }
      if (args.defaultThickness !== undefined) {
        material.defaultThickness = checkedThickness(args.defaultThickness, "defaultThickness");
        changed.push("defaultThickness");
      }
      if (args.sheet !== undefined && args.clearSheet) {
        throw invalid("Use either sheet or clearSheet, not both.", "args.clearSheet");
      }
      if (args.sheet !== undefined) {
        material.sheetWidth = positive(args.sheet.width, "sheet.width");
        material.sheetHeight = positive(args.sheet.height, "sheet.height");
        changed.push("sheet");
      } else if (args.clearSheet) {
        material.sheetWidth = null;
        material.sheetHeight = null;
        changed.push("sheet");
      }
      if (args.minWeb !== undefined && args.clearMinWeb) {
        throw invalid("Use either minWeb or clearMinWeb, not both.", "args.clearMinWeb");
      }
      if (args.minWeb !== undefined) {
        material.minWeb = positive(args.minWeb, "minWeb");
        changed.push("minWeb");
      } else if (args.clearMinWeb) {
        material.minWeb = null;
        changed.push("minWeb");
      }
      if (changed.length === 0) {
        throw invalid("Give at least one field to change.", "args", [...Object.keys(fields), "clearSheet", "clearMinWeb"]);
      }
      return { ids: [material.id], summary: `Material "${material.name}": ${changed.join(", ")} changed` };
    },
  },
  {
    name: "material.delete",
    effect: "destructive",
    actors: "both",
    description: {
      de: "Löscht ein Material, das keine Ausführung nutzt",
      en: "Deletes a material that no variant uses",
    },
    input: { type: "object", required: ["id"], properties: { id: { type: "string", description: "Id of the material." } } },
    run(draft, args: { id: string }) {
      const material = findMaterial(draft, args.id);
      const users = Object.values(draft.catalogVariants)
        .filter((v) => v.materialId === material.id)
        .map((v) => `variant ${v.id}`);
      if (users.length > 0) throw inUse("Material", material.name, users);
      removeRow(draft.materials, material.id);
      return { ids: [material.id], summary: `Material "${material.name}" deleted` };
    },
  },
];
