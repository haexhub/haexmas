import { makeFassung } from "~/lib/catalog/fassung";
import { makeGroupPreview } from "~/lib/catalog/preview";
import { addTags, cleanTags, tagsOf } from "~/lib/catalog/tags";
import { variantColors } from "~/lib/catalog/variantColors";
import { derivePose } from "~/lib/document/pose";
import { removeRow } from "~/lib/document/rows";
import { frameOf, objectParts } from "~/lib/document/objects";
import type { CatalogItem, CatalogObjectMember, CatalogVariant, Doc, Kontur, Part } from "~/lib/document/types";
import { anchorPoint, placeContour, placePoint, unionBounds } from "~/lib/geometry/placement";
import { contourBounds, type Bounds } from "~/lib/geometry/contour";
import { mapPartPlacement, type GroupFrame } from "~/lib/geometry/groupFrame";
import { invalid } from "../errors";
import type { Actor, CommandContext, CommandDef } from "../registry";
import type { Schema } from "../schema";
import { colorArg, findItem, positive, text, checkedThickness } from "./args";
import { placeSchema, resolvePlace, type PlaceSpec } from "./place";

/** The frame that stands for "the object at rest": anchor on the origin, not turned, not scaled, not mirrored. */
const REST: GroupFrame = { x: 0, y: 0, rotation: 0, scale: 1, mirror: false };

export interface MemberSpec {
  item: string;
  variant?: string;
  color?: string;
  dx: number;
  dy: number;
  rotation?: number;
  scale?: number;
  scaleX?: number;
  scaleY?: number;
  mirror?: boolean;
  layerOffset?: number;
  depthOffset?: number;
  ownThickness?: number;
}

type MemberRow = Omit<CatalogObjectMember, "id" | "objectId">;

const memberSchema: Schema = {
  type: "object",
  required: ["item", "dx", "dy"],
  properties: {
    item: { type: "string", description: "Id of the catalog part." },
    variant: { type: "string", description: "Id of its variant. Optional when the part has only one." },
    color: { ...colorArg, description: "Id of the color of this part, one of those its variant can be had in. Default: the first one. Placing the object gives the part this color without asking." },
    dx: { type: "number", description: "Position of the part's anchor point (middle of the bottom edge) to the right of the object's anchor point, in mm." },
    dy: { type: "number", description: "Position of the part's anchor point above the object's anchor point, in mm." },
    rotation: { type: "number", description: "Rotation in degrees, counter-clockwise." },
    scale: { type: "number", description: "Uniform scale, greater than 0. Default 1." },
    scaleX: { type: "number", description: "Scale across, greater than 0. Instead of scale." },
    scaleY: { type: "number", description: "Scale up, greater than 0. Instead of scale." },
    mirror: { type: "boolean", description: "Mirror along the vertical axis." },
    layerOffset: { type: "integer", description: "Layers in front of the layer the object is placed on, 0 is that layer. May be negative. Default 0." },
    depthOffset: { type: "number", description: "Shift in depth in mm." },
    ownThickness: { type: "number", description: "Thickness of this part in mm instead of its layer's." },
  },
};

const anchorSchema: Schema = {
  type: "object",
  description: "Where the anchor point of the object sits in its box (x and y from 0 to 1). When given, dx and dy of the members are measured from the bottom left corner of the box.",
  required: ["x", "y"],
  properties: { x: { type: "number", description: "0 left, 1 right." }, y: { type: "number", description: "0 bottom, 1 top." } },
};

function chooseVariant(doc: Doc, item: CatalogItem, variantId: string | undefined, path: string): CatalogVariant {
  const variants = Object.values(doc.catalogVariants).filter((v) => v.itemId === item.id).sort((a, b) => a.position - b.position);
  if (variants.length === 0) throw invalid(`"${item.name}" has no variant yet. Create one first with variant.create.`, `${path}.item`);
  if (variantId !== undefined) {
    const found = variants.find((v) => v.id === variantId);
    if (!found) throw invalid(`"${item.name}" has no variant "${variantId}".`, `${path}.variant`, variants.map((v) => v.id));
    return found;
  }
  if (variants.length > 1) throw invalid(`"${item.name}" has ${variants.length} variants; say which one with variant.`, `${path}.variant`, variants.map((v) => v.id));
  return variants[0]!;
}

function rowsOf(doc: Doc, members: readonly MemberSpec[]): MemberRow[] {
  if (members.length < 2) throw invalid("An object needs at least two members.", "args.members");
  return members.map((m, index) => {
    const path = `args.members[${index}]`;
    const item = findItem(doc, m.item, `members[${index}].item`);
    if (item.itemKind !== "part") throw invalid(`"${item.name}" is a catalog object. Objects do not contain objects.`, `${path}.item`);
    const variant = chooseVariant(doc, item, m.variant, path);
    if (!Number.isFinite(m.dx) || !Number.isFinite(m.dy)) throw invalid("dx and dy must be numbers.", `${path}.dx`);
    if (m.color !== undefined && !variantColors(doc, variant).some((c) => c.id === m.color)) {
      throw invalid(`"${item.name}" cannot be had in the color "${m.color}" in this variant.`, `${path}.color`, variantColors(doc, variant).map((c) => c.id));
    }
    if (m.scale !== undefined && (m.scaleX !== undefined || m.scaleY !== undefined)) throw invalid("Use either scale or scaleX and scaleY.", `${path}.scale`);
    const scaleX = m.scaleX !== undefined ? positive(m.scaleX, `members[${index}].scaleX`) : positive(m.scale ?? 1, `members[${index}].scale`);
    const scaleY = m.scaleY !== undefined ? positive(m.scaleY, `members[${index}].scaleY`) : positive(m.scale ?? 1, `members[${index}].scale`);
    if (m.layerOffset !== undefined && !Number.isInteger(m.layerOffset)) throw invalid("layerOffset must be a whole number.", `${path}.layerOffset`);
    if (m.ownThickness !== undefined) checkedThickness(m.ownThickness, `members[${index}].ownThickness`);
    return {
      itemId: item.id,
      variantId: variant.id,
      dx: m.dx,
      dy: m.dy,
      rotation: m.rotation ?? 0,
      scaleX,
      scaleY,
      mirror: m.mirror ?? false,
      layerOffset: m.layerOffset ?? 0,
      depthOffset: m.depthOffset ?? 0,
      ownThickness: m.ownThickness ?? null,
      colorId: m.color ?? null,
    };
  });
}

/** The contour of a member relative to the anchor point of the object. */
function memberContour(item: CatalogItem, row: Pick<MemberRow, "dx" | "dy" | "rotation" | "scaleX" | "scaleY" | "mirror">): Kontur {
  return placeContour(item.contour!, { x: row.dx, y: row.dy, anchorX: 0.5, anchorY: 0, rotation: row.rotation, scaleX: row.scaleX, scaleY: row.scaleY, mirror: row.mirror });
}

/** The box of all members, relative to the anchor point of the object. */
export function membersBox(doc: Doc, rows: readonly MemberRow[]): Bounds | null {
  return unionBounds(rows.flatMap((r) => { const b = contourBounds(memberContour(doc.catalogItems[r.itemId]!, r)); return b ? [b] : []; }));
}

function writeObject(doc: Doc, item: CatalogItem, rows: MemberRow[], ctx: Pick<CommandContext, "newId">): void {
  const box = membersBox(doc, rows);
  if (!box) throw invalid("These members have no shape.", "args.members");
  item.width = Math.round(box.width * 1e4) / 1e4;
  item.height = Math.round(box.height * 1e4) / 1e4;
  item.preview = makeGroupPreview(rows.map((r) => memberContour(doc.catalogItems[r.itemId]!, r)));
  for (const old of Object.values(doc.catalogObjectMembers).filter((m) => m.objectId === item.id)) removeRow(doc.catalogObjectMembers, old.id);
  for (const row of rows) {
    const id = ctx.newId();
    doc.catalogObjectMembers[id] = { id, objectId: item.id, ...row };
  }
}

/** With an anchor given, dx and dy count from the bottom left corner of the box: move them so that they count from the anchor. */
function reanchor(doc: Doc, rows: MemberRow[], anchor: { x: number; y: number } | undefined): MemberRow[] {
  if (!anchor) return rows;
  if (!(anchor.x >= 0 && anchor.x <= 1 && anchor.y >= 0 && anchor.y <= 1)) throw invalid("anchor x and y must be between 0 and 1.", "args.anchor");
  const box = membersBox(doc, rows);
  if (!box) return rows;
  const ax = box.minX + anchor.x * box.width;
  const ay = box.minY + anchor.y * box.height;
  return rows.map((r) => ({ ...r, dx: r.dx - ax, dy: r.dy - ay }));
}

/** A new catalog object out of an object of a project (used by `catalog.promote`). */
export function promoteObject(draft: Doc, objectId: string, name: string | undefined, tags: string[] | undefined, ctx: CommandContext) {
  const object = draft.objects[objectId];
  if (!object) throw invalid(`There is no object "${objectId}".`, "args.object");
  const label = (name ?? object.name).trim();
  if (label === "") throw invalid("name must not be empty.", "args.name");
  const parts = objectParts(draft, object.id);
  const base = Math.min(...parts.map((p) => draft.layers[p.layerId ?? ""]?.position ?? 0));
  const frame = frameOf(object);
  const rows: MemberRow[] = parts.map((part) => {
    const item = draft.catalogItems[part.catalogItemId];
    if (!item) throw invalid(`The catalog part of "${part.name}" was deleted. Take that part into the catalog first.`, "args.object");
    if (!draft.catalogVariants[part.variantId] || draft.catalogVariants[part.variantId]!.itemId !== item.id) {
      throw invalid(`The variant of "${part.name}" was deleted. Change it first.`, "args.object");
    }
    // Where the object is at rest, with the part's anchor on the default anchor (middle of the bottom edge).
    const bounds = contourBounds(part.fassung.contour)!;
    const home = placePoint(anchorPoint(bounds, { anchorX: 0.5, anchorY: 0 }), anchorPoint(bounds, part), part);
    const rest = mapPartPlacement(frame, REST, { ...part, x: home[0], y: home[1] });
    const layer = draft.layers[part.layerId ?? ""];
    const offered = variantColors(draft, draft.catalogVariants[part.variantId]!).some((c) => c.id === part.fassung.color.id);
    return {
      itemId: item.id,
      variantId: part.variantId,
      dx: Math.round(rest.x * 1e4) / 1e4,
      dy: Math.round(rest.y * 1e4) / 1e4,
      rotation: rest.rotation,
      scaleX: rest.scaleX,
      scaleY: rest.scaleY,
      mirror: rest.mirror,
      layerOffset: layer ? layer.position - base : 0,
      depthOffset: part.depthOffset,
      ownThickness: part.ownThickness,
      colorId: offered ? part.fassung.color.id : null,
    };
  });
  const id = ctx.newId();
  const item: CatalogItem = {
    id,
    itemKind: "object",
    name: label,
    partKind: "plate",
    contour: null,
    width: 0,
    height: 0,
    preview: "",
    originKind: object.origin.kind === "agent" ? "agent" : "hand",
    originSource: object.origin.source ?? null,
    originAuthor: object.origin.author ?? null,
    originLicense: object.origin.license ?? null,
    originAgent: object.origin.agent ?? null,
    originBrief: object.origin.brief ?? null,
    templateKey: null,
    revision: 1,
  };
  draft.catalogItems[id] = item;
  writeObject(draft, draft.catalogItems[id]!, rows, ctx);
  addTags(draft, id, cleanTags(tags ?? object.tags));
  return { ids: [id], summary: `"${label}" added to the catalog as an object of ${rows.length} parts` };
}

function originFor(actor: Actor) {
  return actor.kind === "agent" ? ({ kind: "agent", agent: actor.name, ...(actor.brief ? { brief: actor.brief } : {}) } as const) : ({ kind: "hand" } as const);
}

export const catalogObjectCommands: CommandDef[] = [
  {
    name: "catalog.create_object",
    effect: "change",
    actors: "both",
    description: {
      de: "Legt ein Katalogobjekt aus mehreren Katalogteilen mit ihrer Anordnung an",
      en: "Creates a catalog object from several catalog parts with their arrangement",
    },
    input: {
      type: "object",
      required: ["name", "members"],
      properties: {
        name: { type: "string", description: "Name of the object, not empty." },
        tags: { type: "array", description: "Tags for searching.", items: { type: "string" } },
        members: { type: "array", description: "At least two members.", items: memberSchema },
        anchor: anchorSchema,
      },
    },
    run(draft, args: { name: string; tags?: string[]; members: MemberSpec[]; anchor?: { x: number; y: number } }, ctx) {
      const name = text(args.name, "name");
      const rows = reanchor(draft, rowsOf(draft, args.members), args.anchor);
      const id = ctx.newId();
      const origin = originFor(ctx.actor);
      draft.catalogItems[id] = {
        id,
        itemKind: "object",
        name,
        partKind: "plate",
        contour: null,
        width: 0,
        height: 0,
        preview: "",
        originKind: origin.kind,
        originSource: null,
        originAuthor: null,
        originLicense: null,
        originAgent: "agent" in origin ? origin.agent : null,
        originBrief: "brief" in origin ? origin.brief ?? null : null,
        templateKey: null,
        revision: 1,
      };
      writeObject(draft, draft.catalogItems[id]!, rows, ctx);
      addTags(draft, id, cleanTags(args.tags ?? []));
      const item = draft.catalogItems[id]!;
      return { ids: [id], summary: `Object "${name}" created from ${rows.length} parts, ${item.width.toFixed(1)} x ${item.height.toFixed(1)} mm` };
    },
  },
  {
    name: "catalog.update_object",
    effect: "change",
    actors: "both",
    description: {
      de: "Ändert Name oder Anordnung eines Katalogobjekts (erhöht die Revision, wenn sich die Teile ändern)",
      en: "Changes name or arrangement of a catalog object (raises the revision when the parts change)",
    },
    input: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "Id of the catalog object." },
        name: { type: "string", description: "New name, not empty." },
        members: { type: "array", description: "Replaces all members, at least two.", items: memberSchema },
        anchor: anchorSchema,
      },
    },
    run(draft, args: { id: string; name?: string; members?: MemberSpec[]; anchor?: { x: number; y: number } }, ctx) {
      const item = findItem(draft, args.id, "id");
      if (item.itemKind !== "object") throw invalid("Only catalog objects have members; use catalog.update_part for parts.", "args.id");
      if (args.name === undefined && args.members === undefined) throw invalid("Give at least one field to change.", "args", ["name", "members", "anchor"]);
      if (args.anchor !== undefined && args.members === undefined) throw invalid("anchor only applies together with members.", "args.anchor");
      const changed: string[] = [];
      if (args.name !== undefined) {
        item.name = text(args.name, "name");
        changed.push("name");
      }
      if (args.members !== undefined) {
        writeObject(draft, item, reanchor(draft, rowsOf(draft, args.members), args.anchor), ctx);
        item.revision += 1;
        changed.push("members");
      }
      return { ids: [item.id], summary: `"${item.name}": ${changed.join(" and ")} changed` };
    },
  },
  {
    name: "object.place",
    effect: "change",
    actors: "both",
    description: {
      de: "Setzt ein Katalogobjekt als Objekt mit allen Teilen in ein Projekt",
      en: "Places a catalog object in a project as an object with all its parts",
    },
    input: {
      type: "object",
      required: ["project", "item", "layer", "place"],
      properties: {
        project: { type: "string", description: "Id of the project." },
        item: { type: "string", description: "Id of the catalog object." },
        layer: { type: "string", description: "Id of the layer the members with layerOffset 0 go on; the others go in front of or behind it." },
        place: { ...placeSchema, description: "Where the anchor point of the object goes. " + (placeSchema.description ?? "") },
        scale: { type: "number", description: "Uniform scale of the whole object, greater than 0 (default 1)." },
      },
    },
    run(draft, args: { project: string; item: string; layer: string; place: PlaceSpec; scale?: number }, ctx) {
      const project = draft.projects[args.project];
      if (!project) throw invalid(`There is no project "${args.project}".`, "args.project");
      const item = findItem(draft, args.item, "item");
      if (item.itemKind !== "object") throw invalid(`"${item.name}" is a catalog part; place it with part.place.`, "args.item");
      const layer = draft.layers[args.layer];
      if (!layer || layer.projectId !== project.id) throw invalid(`There is no layer "${args.layer}" in this project.`, "args.layer");
      const scale = positive(args.scale ?? 1, "scale");
      const members = Object.values(draft.catalogObjectMembers).filter((m) => m.objectId === item.id).sort((a, b) => (a.id < b.id ? -1 : 1));
      if (members.length === 0) throw invalid(`"${item.name}" has no members.`, "args.item");

      const layers = Object.values(draft.layers).filter((l) => l.projectId === project.id).sort((a, b) => a.position - b.position);
      const baseIndex = layers.findIndex((l) => l.id === layer.id);
      const needed = members.map((m) => baseIndex + m.layerOffset);
      if (needed.some((i) => i < 0 || i >= layers.length)) {
        const lo = Math.min(...needed);
        const hi = Math.max(...needed);
        throw invalid(
          `"${item.name}" needs layers from ${lo - baseIndex} to ${hi - baseIndex} around "${layer.name}", but the project has ${layers.length} layers (this one is number ${baseIndex + 1}). Create the missing layers first or choose another layer.`,
          "args.layer",
        );
      }

      const box = membersBox(draft, members);
      if (!box) throw invalid(`"${item.name}" has no shape.`, "args.item");
      // The anchor point of the object is the origin of its members, which may lie anywhere in its box.
      const anchorX = -box.minX / box.width;
      const anchorY = -box.minY / box.height;
      const at = resolvePlace(
        draft,
        args.place,
        {
          projectId: project.id,
          contour: { rings: [{ points: [[0, 0], [box.width, 0], [box.width, box.height], [0, box.height]] }] },
          placement: { anchorX, anchorY, rotation: 0, scaleX: scale, scaleY: scale, mirror: false },
        },
        "args.place",
      );
      const target: GroupFrame = { x: at.x, y: at.y, rotation: 0, scale, mirror: false };

      const objectId = ctx.newId();
      draft.objects[objectId] = {
        id: objectId,
        projectId: project.id,
        catalogItemId: item.id,
        name: item.name,
        tags: tagsOf(draft, item.id),
        anchorX: Math.min(1, Math.max(0, anchorX)),
        anchorY: Math.min(1, Math.max(0, anchorY)),
        x: at.x,
        y: at.y,
        rotation: 0,
        scale,
        mirror: false,
        visible: true,
        locked: false,
        origin: originFor(ctx.actor),
      };
      const ids = [objectId];
      for (const [index, member] of members.entries()) {
        const partItem = draft.catalogItems[member.itemId];
        const variant = draft.catalogVariants[member.variantId];
        if (!partItem || !variant || variant.itemId !== partItem.id) {
          throw invalid(`A member of "${item.name}" refers to a catalog part or variant that no longer exists. Update the object first.`, "args.item");
        }
        if (member.colorId !== null && !variantColors(draft, variant).some((c) => c.id === member.colorId)) {
          throw invalid(`A member of "${item.name}" is in a color its variant cannot be had in any more. Update the object first.`, "args.item");
        }
        const target_layer = layers[needed[index]!]!;
        const placed = mapPartPlacement(REST, target, { x: member.dx, y: member.dy, rotation: member.rotation, scaleX: member.scaleX, scaleY: member.scaleY, mirror: member.mirror });
        const id = ctx.newId();
        const part: Part = {
          id,
          projectId: project.id,
          objectId,
          layerId: target_layer.id,
          catalogItemId: partItem.id,
          variantId: variant.id,
          catalogRevision: partItem.revision,
          fassung: makeFassung(draft, partItem, variant, member.colorId ?? undefined),
          name: partItem.name,
          tags: tagsOf(draft, partItem.id),
          ownThickness: member.ownThickness,
          depthOffset: member.depthOffset,
          anchorX: 0.5,
          anchorY: 0,
          ...placed,
          pose: { position: [0, 0, 0], orientation: [0, 0, 0, 1] },
          visible: true,
          locked: false,
          templateInstanceId: null,
          templateRole: null,
          origin: originFor(ctx.actor),
        };
        part.pose = derivePose(draft, part);
        draft.parts[id] = part;
        ids.push(id);
      }
      return { ids, summary: `Object "${item.name}" placed with ${members.length} parts` };
    },
  },
];
