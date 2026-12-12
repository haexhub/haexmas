import type { Doc, Transparency } from "~/lib/document/types";
import { removeRow } from "~/lib/document/rows";
import { invalid } from "../errors";
import type { CommandDef } from "../registry";
import type { Schema } from "../schema";
import { colorUsers, raiseRevisions } from "~/lib/catalog/variantColors";
import { textureKeys, textureList } from "~/lib/render/textures";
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

const texture: Schema = {
  type: "string",
  description: `Bundled texture drawn over the color: ${textureList.map((t) => `${t.key} (${t.name.en})`).join(", ")}. The color stays the base tone.`,
  enum: [...textureKeys],
};
const clearTexture: Schema = { type: "boolean", description: "Remove the texture. Not together with texture." };

function checkTexture(raw: string): string {
  if (!textureKeys.includes(raw)) throw invalid(`There is no texture "${raw}".`, "args.texture", [...textureKeys]);
  return raw;
}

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
    input: { type: "object", required: ["name", "value", "transparency"], properties: { name, value, transparency, texture } },
    run(draft, args: { name: string; value: string; transparency: Transparency; texture?: string }, ctx) {
      const colorName = checkName(draft, args.name);
      const colorId = ctx.newId();
      draft.colors[colorId] = { id: colorId, name: colorName, value: checkValue(args.value), transparency: args.transparency, texture: args.texture === undefined ? null : checkTexture(args.texture) };
      return { ids: [colorId], summary: `Color "${colorName}" created` };
    },
  },
  {
    name: "color.update",
    effect: "change",
    actors: "both",
    description: {
      de: "Ändert eine Farbe; Katalogteile, die sie führen, bekommen eine neue Revision, Teile in Projekten behalten ihre Fassung, bis sie aktualisiert werden",
      en: "Changes a color; the catalog parts that have it get a new revision, parts in projects keep their copy until they are refreshed",
    },
    input: { type: "object", required: ["id"], properties: { id, name, value, transparency, texture, clearTexture } },
    run(draft, args: { id: string; name?: string; value?: string; transparency?: Transparency; texture?: string; clearTexture?: boolean }) {
      const color = findColor(draft, args.id);
      if (args.name === undefined && args.value === undefined && args.transparency === undefined && args.texture === undefined && !args.clearTexture) {
        throw invalid("Give at least one field to change.", "args", ["name", "value", "transparency", "texture", "clearTexture"]);
      }
      if (args.texture !== undefined && args.clearTexture) throw invalid("Use either texture or clearTexture, not both.", "args.clearTexture");
      let looks = false;
      if (args.name !== undefined) color.name = checkName(draft, args.name, color.id);
      if (args.value !== undefined) {
        const value = checkValue(args.value);
        looks ||= value !== color.value;
        color.value = value;
      }
      if (args.transparency !== undefined) {
        looks ||= args.transparency !== color.transparency;
        color.transparency = args.transparency;
      }
      if (args.texture !== undefined || args.clearTexture) {
        const next = args.clearTexture ? null : checkTexture(args.texture!);
        looks ||= next !== (color.texture || null);
        color.texture = next;
      }
      // What the color looks like changed: the catalog parts that have it offer their copies a refresh.
      if (looks) raiseRevisions(colorUsers(draft, color.id));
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
