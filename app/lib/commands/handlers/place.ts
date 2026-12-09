import type { Doc, Kontur } from "~/lib/document/types";
import type { Bounds } from "~/lib/geometry/contour";
import {
  boxBeside,
  boxInside,
  placedBounds,
  positionForBox,
  unionBounds,
  type Align,
  type Edge,
  type Placement,
} from "~/lib/geometry/placement";
import { getTemplate, type TemplateParams } from "~/lib/templates/template";
import "~/lib/templates/schwibbogen";
import { CommandError, invalid } from "../errors";
import type { Schema } from "../schema";

/**
 * The `place` argument shared by the part commands (contracts/commands.md): an absolute position,
 * a position relative to another part or object, or one relative to the build space. Exactly one
 * of the three forms is given. Positions are those of the part's anchor point, in mm in the
 * project plane (origin bottom left, y up).
 */
export type PlaceSpec = {
  x?: number;
  y?: number;
  relativeTo?: string;
  edge?: Edge;
  center?: boolean;
  offset?: number;
  align?: Align;
  bounds?: "center" | "left" | "right" | "top" | "bottom";
  /** Id of a template instance; `anchor` names a point of the template, `baseline` the height of the foot in mm. */
  template?: string;
  anchor?: string;
  baseline?: number;
};

export const placeSchema: Schema = {
  type: "object",
  description:
    "Where the part goes. Give exactly one form: x and y (absolute, anchor point in mm, origin bottom left, y up); " +
    "relativeTo (id of a part or object) with edge (left, right, top, bottom) or center, plus optional offset (gap in mm) and align; " +
    "or bounds (center, left, right, top, bottom of the build space) with optional offset (distance from that side); " +
    "or template (id of a template instance) with anchor (a point of the template, see template.list) and optional baseline (height of the foot in mm, default the height of the anchor).",
  properties: {
    x: { type: "number", description: "x in mm." },
    y: { type: "number", description: "y in mm." },
    relativeTo: { type: "string", description: "Id of a part or object in the same project." },
    edge: { type: "string", enum: ["left", "right", "top", "bottom"], description: "Side of the reference the new part goes on." },
    center: { type: "boolean", description: "Put the center of the new part on the center of the reference." },
    offset: { type: "number", description: "Gap between the parts, or distance from the side of the build space, in mm. Default 0." },
    align: {
      type: "string",
      enum: ["left", "right", "top", "bottom", "center"],
      description: "How the two line up along the shared side. Beside (left, right): bottom, top or center, default bottom. Above or below: left, right or center, default center.",
    },
    bounds: { type: "string", enum: ["center", "left", "right", "top", "bottom"], description: "Place relative to the build space of the project." },
    template: { type: "string", description: "Id of a template instance in the same project." },
    anchor: { type: "string", description: "Name of a point of the template, for example arch-center." },
    baseline: { type: "number", description: "Height in mm of the foot (the anchor point of the new part) above the bottom of the project." },
  },
};

export interface PlaceContext {
  projectId: string;
  /** The contour of the new part and how it is scaled, rotated and anchored (position not yet known). */
  contour: Kontur;
  placement: Omit<Placement, "x" | "y">;
}

const ALIGN_FOR_EDGE: Record<Edge, readonly Align[]> = {
  left: ["bottom", "top", "center"],
  right: ["bottom", "top", "center"],
  top: ["left", "right", "center"],
  bottom: ["left", "right", "center"],
};

/** The box of a part or object of the project, or a `not_found` error naming the argument. */
function boxOf(draft: Doc, id: string, projectId: string, path: string): Bounds {
  const part = draft.parts[id];
  if (part && part.projectId === projectId) {
    const box = placedBounds(part.fassung.contour, part);
    if (box) return box;
  }
  const object = draft.objects[id];
  if (object && object.projectId === projectId) {
    const boxes = Object.values(draft.parts)
      .filter((p) => p.objectId === id)
      .flatMap((p) => {
        const box = placedBounds(p.fassung.contour, p);
        return box ? [box] : [];
      });
    const union = unionBounds(boxes);
    if (union) return union;
  }
  throw new CommandError({
    code: "not_found",
    message: `There is no part or object "${id}" in this project. Take the id from read_project.`,
    path,
  });
}

/** A named point of a template instance; `baseline` sets the height of the foot. */
function templateAnchor(draft: Doc, spec: PlaceSpec, projectId: string, path: string): { x: number; y: number } {
  const instance = draft.templateInstances[spec.template!];
  if (!instance || instance.projectId !== projectId) {
    throw new CommandError({ code: "not_found", message: `There is no template instance "${spec.template}" in this project. Take the id from read_project.`, path: `${path}.template` });
  }
  const template = getTemplate(instance.templateId);
  const anchors = template.anchors(instance.params as TemplateParams);
  const names = Object.keys(anchors);
  if (spec.anchor === undefined) throw invalid(`template needs an anchor: ${names.join(", ")}.`, `${path}.anchor`, names);
  const point = anchors[spec.anchor];
  if (!point) throw invalid(`The template ${template.id} has no anchor "${spec.anchor}".`, `${path}.anchor`, names);
  if (spec.baseline !== undefined && !Number.isFinite(spec.baseline)) throw invalid("baseline must be a number.", `${path}.baseline`);
  return { x: point.x, y: spec.baseline ?? point.y };
}

/** The anchor position for the new part. Needs the contour of the part, because its size decides. */
export function resolvePlace(draft: Doc, spec: PlaceSpec, ctx: PlaceContext, path = "args.place"): { x: number; y: number } {
  const forms = [
    spec.x !== undefined || spec.y !== undefined ? "x and y" : null,
    spec.relativeTo !== undefined ? "relativeTo" : null,
    spec.bounds !== undefined ? "bounds" : null,
    spec.template !== undefined ? "template" : null,
  ].filter((form): form is string => form !== null);
  if (forms.length !== 1) {
    throw invalid(
      forms.length === 0 ? "place needs a form: x and y, relativeTo, bounds, or template." : `Use only one form in place, got ${forms.join(" and ")}.`,
      path,
      ["x and y", "relativeTo", "bounds", "template"],
    );
  }

  if (spec.x !== undefined || spec.y !== undefined) {
    const { x, y } = spec;
    if (x === undefined || y === undefined || !Number.isFinite(x) || !Number.isFinite(y)) {
      throw invalid("An absolute place needs finite numbers for x and y.", path);
    }
    return { x, y };
  }

  if (spec.template !== undefined) return templateAnchor(draft, spec, ctx.projectId, path);

  const offset = spec.offset ?? 0;
  if (!Number.isFinite(offset)) throw invalid("offset must be a number.", `${path}.offset`);
  const at0 = placedBounds(ctx.contour, { ...ctx.placement, x: 0, y: 0 });
  if (!at0) throw invalid("This part has no shape to place.", path);

  if (spec.relativeTo !== undefined) {
    const reference = boxOf(draft, spec.relativeTo, ctx.projectId, `${path}.relativeTo`);
    if (spec.center) {
      return positionForBox(at0, { centerX: (reference.minX + reference.maxX) / 2, centerY: (reference.minY + reference.maxY) / 2 });
    }
    if (!spec.edge) throw invalid("relativeTo needs edge (left, right, top, bottom) or center.", `${path}.edge`, ["left", "right", "top", "bottom"]);
    if (spec.align !== undefined && !ALIGN_FOR_EDGE[spec.edge].includes(spec.align)) {
      throw invalid(`align ${spec.align} does not fit edge ${spec.edge}.`, `${path}.align`, [...ALIGN_FOR_EDGE[spec.edge]]);
    }
    return positionForBox(at0, boxBeside(reference, spec.edge, offset, spec.align));
  }

  const project = draft.projects[ctx.projectId];
  if (!project || project.boundsW === null || project.boundsH === null) {
    throw invalid("The project has no build space. Set it first with project.set_bounds.", `${path}.bounds`);
  }
  const space: Bounds = { minX: 0, minY: 0, maxX: project.boundsW, maxY: project.boundsH, width: project.boundsW, height: project.boundsH };
  return positionForBox(at0, boxInside(space, spec.bounds!, offset));
}
