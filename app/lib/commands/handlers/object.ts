import { cleanTags } from "~/lib/catalog/tags";
import { derivePose } from "~/lib/document/pose";
import { removeRow } from "~/lib/document/rows";
import { boxInFrame, boxPoint, frameOf, objectParts, planePoints } from "~/lib/document/objects";
import type { Doc, Part, PartObject } from "~/lib/document/types";
import { mapPartPlacement, type GroupFrame } from "~/lib/geometry/groupFrame";
import { unionBounds } from "~/lib/geometry/placement";
import { invalid } from "../errors";
import type { CommandDef } from "../registry";
import type { Schema } from "../schema";
import { findObject, findPart, findProject, positive, text } from "./args";
import { placeSchema, resolvePlace, type PlaceSpec } from "./place";

const FIELDS = ["place", "scale", "rotation", "mirror", "anchor", "visible", "name", "tags"] as const;

/** Moving, turning, scaling or mirroring an object moves its parts, so a part of a template instance leaves it. */
const MOVING = ["place", "scale", "rotation", "mirror"] as const;

const copyOf = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

type UpdateArgs = {
  id: string;
  place?: PlaceSpec;
  scale?: number;
  rotation?: number;
  mirror?: boolean;
  anchor?: { x: number; y: number };
  visible?: boolean;
  name?: string;
  tags?: string[];
};

const inputSchema: Schema = {
  type: "object",
  required: ["id"],
  properties: {
    id: { type: "string", description: "Id of the object." },
    place: { ...placeSchema, description: "Where the anchor point of the object goes. " + (placeSchema.description ?? "") },
    scale: { type: "number", description: "Uniform scale of the whole object, greater than 0. Thickness and depth of the parts do not change." },
    rotation: { type: "number", description: "Rotation of the object in degrees, counter-clockwise, about its anchor point." },
    mirror: { type: "boolean", description: "Mirror the object along its vertical axis." },
    anchor: {
      type: "object",
      description: "Anchor point relative to the box of the object: x and y from 0 to 1. Nothing moves.",
      required: ["x", "y"],
      properties: { x: { type: "number", description: "0 left, 1 right." }, y: { type: "number", description: "0 bottom, 1 top." } },
    },
    visible: { type: "boolean", description: "Show or hide the object and all its parts." },
    name: { type: "string", description: "Name, not empty." },
    tags: { type: "array", description: "Replaces the tags of the object.", items: { type: "string" } },
  },
};

/** Moves the parts of an object from one frame to another and refreshes their pose. */
function moveParts(draft: Doc, parts: Part[], from: GroupFrame, to: GroupFrame, notes: string[]): void {
  for (const part of parts) {
    Object.assign(part, mapPartPlacement(from, to, part));
    if (part.templateInstanceId !== null) {
      part.templateInstanceId = null;
      part.templateRole = null;
      if (!notes.includes("parts detached from their template")) notes.push("parts detached from their template");
    }
    part.pose = derivePose(draft, part);
  }
}

export const objectCommands: CommandDef[] = [
  {
    name: "object.group",
    effect: "change",
    actors: "both",
    description: {
      de: "Fasst Teile eines Projekts zu einem Objekt zusammen; Ebene, Material und Dicke der Teile bleiben",
      en: "Groups parts of a project into one object; layer, material and thickness of the parts stay",
    },
    input: {
      type: "object",
      required: ["parts", "name"],
      properties: {
        parts: { type: "array", description: "Ids of at least two parts of the same project that belong to no object yet.", items: { type: "string" } },
        name: { type: "string", description: "Name of the object, not empty." },
        tags: { type: "array", description: "Tags of the object.", items: { type: "string" } },
      },
    },
    run(draft, args: { parts: string[]; name: string; tags?: string[] }, ctx) {
      const name = text(args.name, "name");
      const parts = [...new Set(args.parts)].map((id, index) => findPart(draft, id, `parts[${index}]`));
      if (parts.length < 2) throw invalid("An object needs at least two different parts.", "args.parts");
      const projectId = parts[0]!.projectId;
      for (const [index, part] of parts.entries()) {
        if (part.projectId !== projectId) throw invalid(`Part "${part.id}" belongs to another project.`, `args.parts[${index}]`);
        if (part.objectId !== null) throw invalid(`"${part.name}" is already part of an object. Objects do not contain objects: ungroup it first.`, `args.parts[${index}]`);
      }
      findProject(draft, projectId);
      const boxes = parts.flatMap((p) => {
        const points = planePoints([p]);
        const xs = points.map((q) => q[0]);
        const ys = points.map((q) => q[1]);
        return points.length === 0 ? [] : [{ minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }];
      });
      const box = unionBounds(boxes);
      if (!box) throw invalid("These parts have no shape to group.", "args.parts");
      const id = ctx.newId();
      draft.objects[id] = {
        id,
        projectId,
        catalogItemId: null,
        name,
        tags: cleanTags(args.tags ?? []).map((t) => t.tag),
        anchorX: 0.5,
        anchorY: 0,
        x: box.minX + box.width / 2,
        y: box.minY,
        rotation: 0,
        scale: 1,
        mirror: false,
        visible: true,
        locked: false,
        origin: { kind: ctx.actor.kind === "agent" ? "agent" : "hand", ...(ctx.actor.kind === "agent" ? { agent: ctx.actor.name, ...(ctx.actor.brief ? { brief: ctx.actor.brief } : {}) } : {}) },
      };
      for (const part of parts) part.objectId = id;
      return { ids: [id], summary: `${parts.length} parts grouped to "${name}"` };
    },
  },
  {
    name: "object.ungroup",
    effect: "change",
    actors: "both",
    description: { de: "Löst ein Objekt auf; die Teile behalten Lage und Größe", en: "Dissolves an object; the parts keep position and size" },
    input: { type: "object", required: ["id"], properties: { id: { type: "string", description: "Id of the object." } } },
    run(draft, args: { id: string }) {
      const object = findObject(draft, args.id);
      const parts = objectParts(draft, object.id);
      for (const part of parts) part.objectId = null;
      removeRow(draft.objects, object.id);
      return { ids: parts.map((p) => p.id), summary: `"${object.name}" dissolved into ${parts.length} parts` };
    },
  },
  {
    name: "object.update",
    effect: "change",
    actors: "both",
    description: {
      de: "Ändert ein Objekt als Ganzes: Position, Skalierung, Drehung, Spiegelung, Ankerpunkt, Sichtbarkeit, Name, Tags",
      en: "Changes an object as a whole: position, scale, rotation, mirror, anchor point, visibility, name, tags",
    },
    input: inputSchema,
    run(draft, args: UpdateArgs) {
      const object = findObject(draft, args.id);
      if (FIELDS.every((field) => args[field] === undefined)) throw invalid("Give at least one field to change.", "args", [...FIELDS]);
      const parts = objectParts(draft, object.id);
      const notes: string[] = [];
      let frame = frameOf(object);
      const from = { ...frame };

      if (args.anchor !== undefined) {
        const { x, y } = args.anchor;
        if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) throw invalid("anchor x and y must be between 0 and 1.", "args.anchor");
        const box = boxInFrame(frame, parts);
        if (box) {
          // The box is read from the current anchor, so the new anchor lands where the fractions say and nothing moves.
          const [px, py] = boxPoint(frame, box, x, y);
          object.x = px;
          object.y = py;
        }
        object.anchorX = x;
        object.anchorY = y;
        frame = frameOf(object);
        from.x = frame.x;
        from.y = frame.y;
      }
      const target: GroupFrame = { ...frame };
      if (args.scale !== undefined) target.scale = positive(args.scale, "scale");
      if (args.rotation !== undefined) {
        if (!Number.isFinite(args.rotation)) throw invalid("rotation must be a number.", "args.rotation");
        target.rotation = args.rotation;
      }
      if (args.mirror !== undefined) target.mirror = args.mirror;
      if (args.place !== undefined) {
        const box = boxInFrame(frame, parts);
        if (!box) throw invalid("This object has no shape to place.", "args.place");
        const width = box.width / frame.scale;
        const height = box.height / frame.scale;
        const at = resolvePlace(
          draft,
          args.place,
          {
            projectId: object.projectId,
            contour: { rings: [{ points: [[0, 0], [width, 0], [width, height], [0, height]] }] },
            placement: { anchorX: object.anchorX, anchorY: object.anchorY, rotation: target.rotation, scaleX: target.scale, scaleY: target.scale, mirror: target.mirror },
          },
          "args.place",
        );
        target.x = at.x;
        target.y = at.y;
      }

      const changed = MOVING.some((field) => args[field] !== undefined);
      if (changed) {
        moveParts(draft, parts, from, target, notes);
        object.x = target.x;
        object.y = target.y;
        object.rotation = target.rotation;
        object.scale = target.scale;
        object.mirror = target.mirror;
      }
      if (args.visible !== undefined) object.visible = args.visible;
      if (args.name !== undefined) object.name = text(args.name, "name");
      if (args.tags !== undefined) object.tags = cleanTags(args.tags).map((t) => t.tag);
      return { ids: [object.id], summary: `"${object.name}" changed` + (notes.length > 0 ? `; ${notes.join("; ")}` : "") };
    },
  },
  {
    name: "object.duplicate",
    effect: "change",
    actors: "both",
    description: { de: "Dupliziert ein Objekt mit allen Teilen; die Kopie ist unabhängig", en: "Duplicates an object with all its parts; the copy is independent" },
    input: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "Id of the object." },
        place: { ...placeSchema, description: "Where the anchor point of the copy goes. Default: shifted by the large step of the project." },
      },
    },
    run(draft, args: { id: string; place?: PlaceSpec }, ctx) {
      const object = findObject(draft, args.id);
      const parts = objectParts(draft, object.id);
      const step = draft.projects[object.projectId]?.stepLarge ?? 5;
      let spot = { x: object.x + step, y: object.y + step };
      if (args.place) {
        const box = boxInFrame(frameOf(object), parts);
        if (!box) throw invalid("This object has no shape to place.", "args.place");
        const w = box.width / object.scale;
        const h = box.height / object.scale;
        spot = resolvePlace(
          draft,
          args.place,
          {
            projectId: object.projectId,
            contour: { rings: [{ points: [[0, 0], [w, 0], [w, h], [0, h]] }] },
            placement: { anchorX: object.anchorX, anchorY: object.anchorY, rotation: object.rotation, scaleX: object.scale, scaleY: object.scale, mirror: object.mirror },
          },
          "args.place",
        );
      }
      const dx = spot.x - object.x;
      const dy = spot.y - object.y;
      const id = ctx.newId();
      const row: PartObject = { ...copyOf(object), id, locked: false, catalogItemId: null, x: spot.x, y: spot.y };
      draft.objects[id] = row;
      const ids = [id];
      for (const part of parts) {
        const copy: Part = { ...copyOf(part), id: ctx.newId(), objectId: id, locked: false, templateInstanceId: null, templateRole: null, x: part.x + dx, y: part.y + dy };
        copy.pose = derivePose(draft, copy);
        draft.parts[copy.id] = copy;
        ids.push(copy.id);
      }
      return { ids, summary: `"${object.name}" duplicated with ${parts.length} parts` };
    },
  },
  {
    name: "object.lock",
    effect: "change",
    actors: "user",
    description: { de: "Sperrt Objekte gegen Änderungen durch Agenten oder gibt sie frei (nur Nutzer)", en: "Locks objects against changes by agents or releases them (user only)" },
    input: {
      type: "object",
      required: ["ids", "locked"],
      properties: {
        ids: { type: "array", description: "Ids of the objects.", items: { type: "string" } },
        locked: { type: "boolean", description: "true to lock, false to release." },
      },
    },
    run(draft, args: { ids: string[]; locked: boolean }) {
      for (const [index, id] of args.ids.entries()) findObject(draft, id, `ids[${index}]`).locked = args.locked;
      return { ids: args.ids, summary: `${args.ids.length} objects ${args.locked ? "locked" : "released"}` };
    },
  },
  {
    name: "object.delete",
    effect: "destructive",
    actors: "both",
    description: { de: "Löscht ein Objekt mit allen seinen Teilen", en: "Deletes an object with all its parts" },
    input: { type: "object", required: ["id"], properties: { id: { type: "string", description: "Id of the object." } } },
    run(draft, args: { id: string }) {
      const object = findObject(draft, args.id);
      const parts = objectParts(draft, object.id);
      for (const part of parts) removeRow(draft.parts, part.id);
      removeRow(draft.objects, object.id);
      return { ids: [object.id, ...parts.map((p) => p.id)], summary: `"${object.name}" deleted with ${parts.length} parts` };
    },
  },
];
