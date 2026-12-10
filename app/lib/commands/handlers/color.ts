import type { Doc, Transparency } from "~/lib/document/types";
import { removeRow } from "~/lib/document/rows";
import { invalid } from "../errors";
import type { CommandDef } from "../registry";
import type { Schema } from "../schema";
import { findColor, inUse, text } from "./args";

const TRANSPARENCY = ["opaque", "translucent", "clear"] as const satisfies readonly Transparency[];
const HEX = /^#[0-9a-fA-F]{6}$/;

const id = { type: "string", description: "Id of the color." } as const;
const name = { type: "string", description: "Name, not empty, unique in the vault ignoring case." } as const;
const value = { type: "string", description: "Color as #rrggbb." } as const;
const transparency: Schema = {
  type: "string",
  description: "How much one sees through the material: opaque, translucent or clear.",
  enum: [...TRANSPARENCY],
};

function checkValue(raw: string): string {
  if (!HEX.test(raw)) throw invalid(`value must be a color written as #rrggbb, got "${raw}".`, "args.value");
  return raw.toLowerCase();
}

/** Color names are unique in the vault ignoring case; `except` is the color being renamed. */
function checkName(draft: Doc, raw: string, except?: string): string {
  const trimmed = text(raw, "name");
  const taken = Object.values(draft.colors).find((c) => c.id !== except && c.name.toLowerCase() === trimmed.toLowerCase());
  if (taken) throw invalid(`There is already a color named "${taken.name}".`, "args.name", [taken.name]);
  return trimmed;
}

export const colorCommands: CommandDef[] = [
  {
    name: "color.create",
    effect: "change",
    actors: "both",
    description: { de: "Legt eine Farbe im Katalog an", en: "Creates a color in the catalog" },
    input: { type: "object", required: ["name", "value", "transparency"], properties: { name, value, transparency } },
    run(draft, args: { name: string; value: string; transparency: Transparency }, ctx) {
      const colorName = checkName(draft, args.name);
      const colorId = ctx.newId();
      draft.colors[colorId] = { id: colorId, name: colorName, value: checkValue(args.value), transparency: args.transparency, texture: null };
      return { ids: [colorId], summary: `Color "${colorName}" created` };
    },
  },
  {
    name: "color.update",
    effect: "change",
    actors: "both",
    description: {
      de: "Ändert eine Farbe; Teile in Projekten behalten ihre Fassung, bis sie aktualisiert werden",
      en: "Changes a color; parts in projects keep their copy until they are refreshed",
    },
    input: { type: "object", required: ["id"], properties: { id, name, value, transparency } },
    run(draft, args: { id: string; name?: string; value?: string; transparency?: Transparency }) {
      const color = findColor(draft, args.id);
      if (args.name === undefined && args.value === undefined && args.transparency === undefined) {
        throw invalid("Give at least one field to change.", "args", ["name", "value", "transparency"]);
      }
      if (args.name !== undefined) color.name = checkName(draft, args.name, color.id);
      if (args.value !== undefined) color.value = checkValue(args.value);
      if (args.transparency !== undefined) color.transparency = args.transparency;
      return { ids: [color.id], summary: `Color "${color.name}" changed` };
    },
  },
  {
    name: "color.delete",
    effect: "destructive",
    actors: "both",
    description: {
      de: "Löscht eine Farbe, die keine Ausführung, kein Objekt und kein Material nutzt",
      en: "Deletes a color that no variant, no object and no material uses",
    },
    input: { type: "object", required: ["id"], properties: { id } },
    run(draft, args: { id: string }) {
      const color = findColor(draft, args.id);
      const users = [
        ...Object.values(draft.materials).filter((m) => m.colorId === color.id).map((m) => `material ${m.id}`),
        ...Object.values(draft.catalogVariants).filter((v) => v.colorId === color.id).map((v) => `variant ${v.id}`),
        ...Object.values(draft.catalogVariantColors).filter((row) => row.colorId === color.id).map((row) => `variant ${row.variantId}`),
        ...Object.values(draft.catalogObjectMembers).filter((m) => m.colorId === color.id).map((m) => `object ${m.objectId}`),
      ];
      users.splice(0, users.length, ...new Set(users));
      if (users.length > 0) throw inUse("Color", color.name, users);
      removeRow(draft.colors, color.id);
      return { ids: [color.id], summary: `Color "${color.name}" deleted` };
    },
  },
];
