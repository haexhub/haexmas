import { catalogState } from "~/lib/catalog/fassung";
import { placedBounds } from "~/lib/geometry/placement";
import { layerDepths, partDepthRange, totalDepth } from "./depth";
import type { Doc, Herkunft, Kontur, Part } from "./types";

/**
 * The state of one project as a tool answer (contracts/tools.md, `read_project`): the overview
 * names everything but carries no contour points, so a project of two hundred parts stays small;
 * `full` adds the contours of the parts asked for.
 */

export interface PartView {
  id: string;
  name: string;
  tags: string[];
  layerId: string | null;
  objectId: string | null;
  catalogItemId: string;
  variantId: string;
  material: { id: string; name: string; thickness: number };
  color: { id: string; name: string; value: string; texture: string | null };
  /** Width and height of the part as placed, in mm. */
  size: { width: number; height: number };
  placement: { x: number; y: number; rotation: number; scaleX: number; scaleY: number; mirror: boolean; anchorX: number; anchorY: number; depthOffset: number };
  depth: { back: number; front: number } | null;
  visible: boolean;
  locked: boolean;
  katalogNeuer: boolean;
  /** Only when the catalog part was deleted; the part keeps its shape. */
  catalogDeleted?: true;
  herkunft: Herkunft;
  /** Only for a part that a template instance made and still controls. */
  template?: { instance: string; role: string };
  contour?: Kontur;
}

export interface ProjectView {
  project: { id: string; name: string; bounds: { width: number; height: number } | null; minWeb: number; grid: number; stepSmall: number; stepLarge: number };
  layers: { id: string; name: string; position: number; thickness: number; gap: number; visible: boolean; depth: { start: number; end: number }; parts: number }[];
  totalDepth: number;
  templateInstances: { id: string; template: string; params: Record<string, unknown>; parts: number }[];
  objects: {
    id: string;
    name: string;
    tags: string[];
    catalogItemId: string | null;
    placement: { x: number; y: number; rotation: number; scale: number; mirror: boolean; anchorX: number; anchorY: number };
    visible: boolean;
    locked: boolean;
    herkunft: Herkunft;
    parts: string[];
  }[];
  parts: PartView[];
  totalParts: number;
  /** Set when `limit` cut the list: the `offset` of the next page. */
  nextOffset?: number;
  depth: "overview" | "full";
}

export interface ReadOptions {
  depth?: "overview" | "full";
  /** With `full`: only these parts and objects (an object brings its parts). */
  ids?: readonly string[];
  /** Page through the parts when the answer would be too large. */
  limit?: number;
  offset?: number;
}

const byId = <T extends { id: string }>(a: T, b: T): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

function partView(doc: Doc, part: Part, depths: ReturnType<typeof layerDepths>, withContour: boolean): PartView {
  const box = placedBounds(part.fassung.contour, part);
  const state = catalogState(doc, part);
  const { material, color } = part.fassung;
  return {
    id: part.id,
    name: part.name,
    tags: part.tags,
    layerId: part.layerId,
    objectId: part.objectId,
    catalogItemId: part.catalogItemId,
    variantId: part.variantId,
    material: { id: material.id, name: material.name, thickness: part.ownThickness ?? material.thickness },
    color: { id: color.id, name: color.name, value: color.value, texture: color.texture ?? null },
    size: { width: box?.width ?? 0, height: box?.height ?? 0 },
    placement: {
      x: part.x,
      y: part.y,
      rotation: part.rotation,
      scaleX: part.scaleX,
      scaleY: part.scaleY,
      mirror: part.mirror,
      anchorX: part.anchorX,
      anchorY: part.anchorY,
      depthOffset: part.depthOffset,
    },
    depth: partDepthRange(part, depths),
    visible: part.visible,
    locked: part.locked,
    katalogNeuer: state === "newer",
    ...(state === "deleted" ? { catalogDeleted: true as const } : {}),
    herkunft: part.origin,
    ...(part.templateInstanceId !== null && part.templateRole !== null ? { template: { instance: part.templateInstanceId, role: part.templateRole } } : {}),
    ...(withContour ? { contour: part.fassung.contour } : {}),
  };
}

/** The view of project `projectId`. The project must be loaded; the caller checks that it exists. */
export function readProject(doc: Doc, projectId: string, options: ReadOptions = {}): ProjectView {
  const project = doc.projects[projectId]!;
  const depth = options.depth ?? "overview";
  const layers = Object.values(doc.layers).filter((l) => l.projectId === projectId);
  const parts = Object.values(doc.parts).filter((p) => p.projectId === projectId);
  const objects = Object.values(doc.objects).filter((o) => o.projectId === projectId);
  const depths = layerDepths(layers);

  const asked = options.ids && depth === "full" ? new Set(options.ids) : null;
  const shown = (part: Part): boolean => asked === null || asked.has(part.id) || (part.objectId !== null && asked.has(part.objectId));
  const objectShown = (id: string): boolean => asked === null || asked.has(id) || parts.some((p) => p.objectId === id && asked.has(p.id));

  const wanted = parts.filter(shown).sort(byId);
  const offset = Math.max(0, Math.floor(options.offset ?? 0));
  const next = options.limit === undefined ? wanted.length : Math.min(wanted.length, offset + Math.max(1, Math.floor(options.limit)));
  const page = wanted.slice(offset, next);

  return {
    project: {
      id: project.id,
      name: project.name,
      bounds: project.boundsW !== null && project.boundsH !== null ? { width: project.boundsW, height: project.boundsH } : null,
      minWeb: project.minWeb,
      grid: project.grid,
      stepSmall: project.stepSmall,
      stepLarge: project.stepLarge,
    },
    layers: [...layers]
      .sort((a, b) => a.position - b.position || byId(a, b))
      .map((l) => {
        const range = depths.get(l.id) ?? { start: 0, thickness: l.thickness };
        return {
          id: l.id,
          name: l.name,
          position: l.position,
          thickness: l.thickness,
          gap: l.gap,
          visible: l.visible,
          depth: { start: range.start, end: range.start + range.thickness },
          parts: parts.filter((p) => p.layerId === l.id).length,
        };
      }),
    totalDepth: totalDepth(layers, parts),
    templateInstances: Object.values(doc.templateInstances)
      .filter((t) => t.projectId === projectId)
      .sort(byId)
      .map((t) => ({ id: t.id, template: t.templateId, params: t.params, parts: parts.filter((p) => p.templateInstanceId === t.id).length })),
    objects: objects
      .filter((o) => objectShown(o.id))
      .sort(byId)
      .map((o) => ({
        id: o.id,
        name: o.name,
        tags: o.tags,
        catalogItemId: o.catalogItemId,
        placement: { x: o.x, y: o.y, rotation: o.rotation, scale: o.scale, mirror: o.mirror, anchorX: o.anchorX, anchorY: o.anchorY },
        visible: o.visible,
        locked: o.locked,
        herkunft: o.origin,
        parts: parts.filter((p) => p.objectId === o.id).map((p) => p.id).sort(),
      })),
    parts: page.map((p) => partView(doc, p, depths, depth === "full")),
    totalParts: wanted.length,
    ...(next < wanted.length ? { nextOffset: next } : {}),
    depth,
  };
}
