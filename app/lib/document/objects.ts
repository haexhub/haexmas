import type { Doc, Part, PartObject } from "~/lib/document/types";
import { fromLocal, toLocal, type GroupFrame } from "~/lib/geometry/groupFrame";
import { placeContour } from "~/lib/geometry/placement";
import type { Point } from "~/lib/geometry/contour";

/** The parts of an object, in a stable order. */
export const objectParts = (doc: Doc, objectId: string): Part[] =>
  Object.values(doc.parts)
    .filter((p) => p.objectId === objectId)
    .sort((a, b) => (a.id < b.id ? -1 : 1));

export const frameOf = (o: Pick<PartObject, "x" | "y" | "rotation" | "scale" | "mirror">): GroupFrame => ({ x: o.x, y: o.y, rotation: o.rotation, scale: o.scale, mirror: o.mirror });

/** Every contour point of the parts, in the project plane. */
export const planePoints = (parts: readonly Part[]): Point[] => parts.flatMap((p) => placeContour(p.fassung.contour, p).rings.flatMap((r) => r.points));

export interface LocalBox {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

/** The box of the parts in the frame of the group, relative to its anchor and in mm of the plane (scaled). */
export function boxInFrame(frame: GroupFrame, parts: readonly Part[]): LocalBox | null {
  const points = planePoints(parts).map((p) => toLocal(frame, p).map((v) => v * frame.scale) as Point);
  if (points.length === 0) return null;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return { minX, minY, width: Math.max(...xs) - minX, height: Math.max(...ys) - minY };
}

/** The plane position of a point of the group's box given as fractions (0 left or bottom, 1 right or top). */
export function boxPoint(frame: GroupFrame, box: LocalBox, fx: number, fy: number): Point {
  return fromLocal(frame, [(box.minX + fx * box.width) / frame.scale, (box.minY + fy * box.height) / frame.scale]);
}

/** The frame the handles of the editor use for an object: its box as a rectangle, with the anchor where it really is in the box. */
export function handleFrameOfObject(object: PartObject, parts: readonly Part[]) {
  const frame = frameOf(object);
  const box = boxInFrame(frame, parts);
  if (!box || box.width === 0 || box.height === 0) return null;
  const width = box.width / frame.scale;
  const height = box.height / frame.scale;
  return {
    contour: { rings: [{ points: [[0, 0], [width, 0], [width, height], [0, height]] as [number, number][] }] },
    x: frame.x,
    y: frame.y,
    rotation: frame.rotation,
    scaleX: frame.scale,
    scaleY: frame.scale,
    mirror: frame.mirror,
    anchorX: -box.minX / box.width,
    anchorY: -box.minY / box.height,
  };
}
