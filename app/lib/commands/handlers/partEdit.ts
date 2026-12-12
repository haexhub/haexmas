import { sheetFit } from "~/lib/checks/sheetFormat";
import { keptColor, makeFassung } from "~/lib/catalog/fassung";
import { cleanTags } from "~/lib/catalog/tags";
import { derivePose } from "~/lib/document/pose";
import { removeRow } from "~/lib/document/rows";
import type { Part } from "~/lib/document/types";
import { contourBounds } from "~/lib/geometry/contour";
import { anchorPoint, placePoint } from "~/lib/geometry/placement";
import { invalid } from "../errors";
import type { CommandDef } from "../registry";
import type { Schema } from "../schema";
import { findLayer, findPart, positive, text, checkedThickness } from "./args";
import { placeSchema, resolvePlace, type PlaceSpec } from "./place";

type UpdateArgs = {
  id: string;
  place?: PlaceSpec;
  scale?: number;
  size?: { width: number; height: number };
  rotation?: number;
  mirror?: boolean;
  variant?: string;
  color?: string;
  layer?: string;
  ownThickness?: number;
  clearOwnThickness?: boolean;
  depthOffset?: number;
  anchor?: { x: number; y: number };
  visible?: boolean;
  name?: string;
  tags?: string[];
};

const mm = (n: number): string => `${Math.round(n * 10) / 10}`;

/** A note when the part, as it is now, does not fit on the sheet of its new material (the check reports it too). */
function sheetNote(part: Pick<Part, "fassung" | "scaleX" | "scaleY">): string[] {
  const fit = sheetFit(part);
  return fit && !fit.fits ? [`it is ${mm(fit.width)} x ${mm(fit.height)} mm and does not fit on a sheet of ${fit.material} (${mm(fit.sheet.width)} x ${mm(fit.sheet.height)} mm)`] : [];
}

const FIELDS = ["place", "scale", "size", "rotation", "mirror", "variant", "color", "layer", "ownThickness", "clearOwnThickness", "depthOffset", "anchor", "visible", "name", "tags"] as const;

/** Changing these cuts the link to a template instance (contracts/commands.md, `part.update`). */
const DETACHING = ["place", "scale", "size", "rotation", "mirror", "variant", "anchor"] as const;

const inputSchema: Schema = {
  type: "object",
  required: ["id"],
  properties: {
    id: { type: "string", description: "Id of the part." },
    place: placeSchema,
    scale: { type: "number", description: "Uniform scale factor, greater than 0." },
    size: {
      type: "object",
      description: "Size in mm instead of scale. It should be one of the sizes the variant offers; another size is accepted and run_checks reports it as size_not_offered.",
      required: ["width", "height"],
      properties: {
        width: { type: "number", description: "Width in mm, greater than 0." },
        height: { type: "number", description: "Height in mm, greater than 0." },
      },
    },
    rotation: { type: "number", description: "Rotation in degrees, counter-clockwise." },
    mirror: { type: "boolean", description: "Mirror along the vertical axis." },
    variant: { type: "string", description: "Id of another variant of the same catalog part; the part takes a fresh copy of it." },
    color: {
      type: "string",
      description:
        "Id of the color, one of those the variant of the part can be had in. With variant: the color in the new variant (default: the part's color if the new variant offers it, else its first color). Alone: only the color changes.",
    },
    layer: { type: "string", description: "Id of the layer the part sits on." },
    ownThickness: { type: "number", description: "Thickness of this part in mm instead of its layer's, greater than 0 and at most 100." },
    clearOwnThickness: { type: "boolean", description: "Go back to the thickness of the layer." },
    depthOffset: { type: "number", description: "Shift in depth in mm, may be negative." },
    anchor: {
      type: "object",
      description: "Anchor point relative to the part's box: x and y from 0 to 1. The part does not move.",
      required: ["x", "y"],
      properties: { x: { type: "number", description: "0 left, 1 right." }, y: { type: "number", description: "0 bottom, 1 top." } },
    },
    visible: { type: "boolean", description: "Show or hide the part." },
    name: { type: "string", description: "Name, not empty." },
    tags: { type: "array", description: "Replaces the tags of the part.", items: { type: "string" } },
  },
};

export const partEditCommands: CommandDef[] = [
  {
    name: "part.update",
    effect: "change",
    actors: "both",
    description: {
      de: "Ändert ein Teil im Projekt: Position, Größe, Drehung, Spiegelung, Ausführung, Farbe, Ebene, Dicke, Anker, Sichtbarkeit, Name, Tags",
      en: "Changes a part in a project: position, size, rotation, mirror, variant, color, layer, thickness, anchor, visibility, name, tags",
    },
    input: inputSchema,
    run(draft, args: UpdateArgs) {
      const part = findPart(draft, args.id);
      if (FIELDS.every((field) => args[field] === undefined)) {
        throw invalid("Give at least one field to change.", "args", [...FIELDS]);
      }
      if (args.scale !== undefined && args.size !== undefined) throw invalid("Use either scale or size, not both.", "args.size");
      if (args.ownThickness !== undefined && args.clearOwnThickness) throw invalid("Use either ownThickness or clearOwnThickness, not both.", "args.clearOwnThickness");
      const notes: string[] = [];

      if (args.variant !== undefined) {
        const item = draft.catalogItems[part.catalogItemId];
        if (!item) throw invalid(`The catalog part of "${part.name}" was deleted, so it has no variants to choose from.`, "args.variant");
        const variants = Object.values(draft.catalogVariants).filter((v) => v.itemId === item.id);
        const variant = variants.find((v) => v.id === args.variant);
        if (!variant) {
          throw invalid(
            `"${item.name}" has no variant "${args.variant}". Take one of the valid ones, or create the one you want with variant.create (item "${item.id}") and use its id.`,
            "args.variant",
            variants.map((v) => v.id),
          );
        }
        part.fassung = makeFassung(draft, item, variant, args.color ?? keptColor(draft, variant, part.fassung.color.id));
        part.variantId = variant.id;
        part.catalogRevision = item.revision;
      } else if (args.color !== undefined) {
        // Only the color changes: contour, material and size stay as they are, even when the catalog has moved on.
        const item = draft.catalogItems[part.catalogItemId];
        const variant = draft.catalogVariants[part.variantId];
        if (!item || !variant || variant.itemId !== item.id) {
          throw invalid(`The variant of "${part.name}" is gone from the catalog, so there is no list of colors to choose from. Change the variant first.`, "args.color");
        }
        part.fassung.color = makeFassung(draft, item, variant, args.color).color;
      }
      if (args.scale !== undefined) {
        const scale = positive(args.scale, "scale");
        part.scaleX = scale;
        part.scaleY = scale;
      }
      if (args.size !== undefined) {
        const bounds = contourBounds(part.fassung.contour);
        if (!bounds || bounds.width === 0 || bounds.height === 0) throw invalid("This part has no size to scale from.", "args.size");
        part.scaleX = positive(args.size.width, "size.width") / bounds.width;
        part.scaleY = positive(args.size.height, "size.height") / bounds.height;
      }
      if (args.rotation !== undefined) {
        if (!Number.isFinite(args.rotation)) throw invalid("rotation must be a number.", "args.rotation");
        part.rotation = args.rotation;
      }
      if (args.mirror !== undefined) part.mirror = args.mirror;
      if (args.anchor !== undefined) {
        const { x, y } = args.anchor;
        if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) throw invalid("anchor x and y must be between 0 and 1.", "args.anchor");
        const bounds = contourBounds(part.fassung.contour);
        if (bounds) {
          // Keep the shape where it is: the new anchor point goes to where it is now.
          const moved = placePoint(anchorPoint(bounds, { anchorX: x, anchorY: y }), anchorPoint(bounds, part), part);
          part.x = moved[0];
          part.y = moved[1];
        }
        part.anchorX = x;
        part.anchorY = y;
      }
      if (args.layer !== undefined) {
        const layer = findLayer(draft, args.layer, "layer");
        if (layer.projectId !== part.projectId) throw invalid(`Layer "${layer.id}" belongs to another project.`, "args.layer");
        part.layerId = layer.id;
      }
      if (args.place !== undefined) {
        if (args.place.relativeTo === part.id) throw invalid("A part cannot be placed relative to itself.", "args.place.relativeTo");
        const { x, y } = resolvePlace(draft, args.place, { projectId: part.projectId, contour: part.fassung.contour, placement: part });
        part.x = x;
        part.y = y;
      }
      if (args.ownThickness !== undefined) part.ownThickness = checkedThickness(args.ownThickness, "ownThickness");
      if (args.clearOwnThickness) part.ownThickness = null;
      if (args.depthOffset !== undefined) {
        if (!Number.isFinite(args.depthOffset)) throw invalid("depthOffset must be a number.", "args.depthOffset");
        part.depthOffset = args.depthOffset;
      }
      if (args.visible !== undefined) part.visible = args.visible;
      if (args.name !== undefined) part.name = text(args.name, "name");
      if (args.tags !== undefined) part.tags = cleanTags(args.tags).map((t) => t.tag);

      if (args.variant !== undefined) notes.push(...sheetNote(part));

      if (part.templateInstanceId !== null && DETACHING.some((field) => args[field] !== undefined)) {
        part.templateInstanceId = null;
        part.templateRole = null;
        notes.push("detached from its template, so template changes no longer reach it");
      }
      part.pose = derivePose(draft, part);
      return { ids: [part.id], summary: `"${part.name}" changed` + (notes.length > 0 ? `; ${notes.join("; ")}` : "") };
    },
  },
  {
    name: "part.duplicate",
    effect: "change",
    actors: "both",
    description: {
      de: "Dupliziert ein Teil; die Kopie ist unabhängig vom Original",
      en: "Duplicates a part; the copy is independent of the original",
    },
    input: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "Id of the part." },
        place: { ...placeSchema, description: "Where the copy goes. Default: shifted by the large step of the project." },
      },
    },
    run(draft, args: { id: string; place?: PlaceSpec }, ctx) {
      const part = findPart(draft, args.id);
      const project = draft.projects[part.projectId];
      const step = project?.stepLarge ?? 5;
      const spot = args.place
        ? resolvePlace(draft, args.place, { projectId: part.projectId, contour: part.fassung.contour, placement: part })
        : { x: part.x + step, y: part.y + step };
      const id = ctx.newId();
      const copy: Part = {
        ...snapshot(part),
        id,
        objectId: null,
        locked: false,
        templateInstanceId: null,
        templateRole: null,
        x: spot.x,
        y: spot.y,
      };
      copy.pose = derivePose(draft, copy);
      draft.parts[id] = copy;
      return { ids: [id], summary: `"${part.name}" duplicated` };
    },
  },
  {
    name: "part.lock",
    effect: "change",
    actors: "user",
    description: {
      de: "Sperrt Teile gegen Änderungen durch Agenten oder gibt sie frei (nur Nutzer)",
      en: "Locks parts against changes by agents or releases them (user only)",
    },
    input: {
      type: "object",
      required: ["ids", "locked"],
      properties: {
        ids: { type: "array", description: "Ids of the parts.", items: { type: "string" } },
        locked: { type: "boolean", description: "true to lock, false to release." },
      },
    },
    run(draft, args: { ids: string[]; locked: boolean }) {
      for (const [index, id] of args.ids.entries()) findPart(draft, id, `ids[${index}]`).locked = args.locked;
      return { ids: args.ids, summary: `${args.ids.length} parts ${args.locked ? "locked" : "released"}` };
    },
  },
  {
    name: "part.delete",
    effect: "destructive",
    actors: "both",
    description: { de: "Löscht ein Teil aus dem Projekt", en: "Deletes a part from a project" },
    input: { type: "object", required: ["id"], properties: { id: { type: "string", description: "Id of the part." } } },
    run(draft, args: { id: string }) {
      const part = findPart(draft, args.id);
      removeRow(draft.parts, part.id);
      return { ids: [part.id], summary: `"${part.name}" deleted` };
    },
  },
];

/** A plain copy of a row: `structuredClone` cannot copy an Immer draft, JSON can (rows are plain data). */
function snapshot(part: Part): Part {
  return JSON.parse(JSON.stringify(part)) as Part;
}
