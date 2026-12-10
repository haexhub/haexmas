import type { Bounds } from "~/lib/geometry/contour";
import { contourBounds } from "~/lib/geometry/contour";
import type { Placement } from "~/lib/geometry/placement";
import type { Kontur } from "~/lib/document/types";

/** What the handles need of a part: the catalog contour and how it is placed. */
export interface Frame extends Placement {
  contour: Kontur;
}

export type Point2 = { x: number; y: number };
/** A handle of the box: 0 is the left or bottom side, 1 the right or top side, 0.5 the middle. */
export type Handle = { hx: 0 | 0.5 | 1; hy: 0 | 0.5 | 1 };

export interface Resolved {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  /** The size in mm that goes with the scale, as `part.update` takes it. */
  width: number;
  height: number;
}

/** Positions and sizes are kept to 0.01 mm (FR-053). */
export const round2 = (n: number): number => Math.round(n * 100) / 100;
const MIN_SIZE = 0.01;
const rad = (deg: number) => (deg * Math.PI) / 180;

function size0(frame: Frame): Bounds {
  const bounds = contourBounds(frame.contour);
  if (!bounds) throw new Error("This part has no shape.");
  return bounds;
}

/** The plane point to a point in the part's own frame: origin at the anchor, axes along the part (mirror and rotation undone). */
export function toLocal(frame: Frame, p: Point2): Point2 {
  const dx = p.x - frame.x;
  const dy = p.y - frame.y;
  const cos = Math.cos(rad(-frame.rotation));
  const sin = Math.sin(rad(-frame.rotation));
  const lx = dx * cos - dy * sin;
  return { x: frame.mirror ? -lx : lx, y: dx * sin + dy * cos };
}

export function toPlane(frame: Frame, p: Point2): Point2 {
  const lx = frame.mirror ? -p.x : p.x;
  const cos = Math.cos(rad(frame.rotation));
  const sin = Math.sin(rad(frame.rotation));
  return { x: frame.x + lx * cos - p.y * sin, y: frame.y + lx * sin + p.y * cos };
}

/** The part's box in its own frame (relative to the anchor), in mm. */
export function localBox(frame: Frame): { minX: number; minY: number; width: number; height: number } {
  const b = size0(frame);
  const width = b.width * frame.scaleX;
  const height = b.height * frame.scaleY;
  return { minX: -frame.anchorX * width, minY: -frame.anchorY * height, width, height };
}

/** Where a handle sits in the plane. */
export function handlePoint(frame: Frame, handle: Handle): Point2 {
  const box = localBox(frame);
  return toPlane(frame, { x: box.minX + handle.hx * box.width, y: box.minY + handle.hy * box.height });
}

export interface ScaleOptions {
  /** Keep the proportions (the default with a corner handle; hold a key to free it). */
  proportional: boolean;
  /** Sizes the variant offers when it has fixed ones: the result is the nearest of them. */
  sizes?: readonly (readonly [number, number])[];
}

/**
 * Drag `handle` to `pointer`. The opposite side of the box stays where it is; the anchor moves along with the box.
 * With fixed sizes the result is the nearest offered size, otherwise it is exact to 0.01 mm.
 */
export function scaleByHandle(frame: Frame, handle: Handle, pointer: Point2, options: ScaleOptions): Resolved {
  const box = localBox(frame);
  const base = size0(frame);
  const p = toLocal(frame, pointer);
  const fixed = { x: box.minX + (1 - handle.hx) * box.width, y: box.minY + (1 - handle.hy) * box.height };

  let width = handle.hx === 0.5 ? box.width : Math.max(MIN_SIZE, handle.hx === 1 ? p.x - fixed.x : fixed.x - p.x);
  let height = handle.hy === 0.5 ? box.height : Math.max(MIN_SIZE, handle.hy === 1 ? p.y - fixed.y : fixed.y - p.y);

  if (options.sizes && options.sizes.length > 0) {
    const nearest = [...options.sizes].sort((a, b) => Math.hypot(a[0] - width, a[1] - height) - Math.hypot(b[0] - width, b[1] - height))[0]!;
    [width, height] = nearest;
  } else if (options.proportional) {
    const factor = handle.hx === 0.5 ? height / box.height : handle.hy === 0.5 ? width / box.width : Math.max(width / box.width, height / box.height);
    width = box.width * factor;
    height = box.height * factor;
  }
  width = Math.max(MIN_SIZE, round2(width));
  height = Math.max(MIN_SIZE, round2(height));

  // The side that does not move keeps its place; a middle handle keeps the middle.
  const minX = handle.hx === 1 ? fixed.x : handle.hx === 0 ? fixed.x - width : box.minX + box.width / 2 - width / 2;
  const minY = handle.hy === 1 ? fixed.y : handle.hy === 0 ? fixed.y - height : box.minY + box.height / 2 - height / 2;
  const at = toPlane(frame, { x: minX + frame.anchorX * width, y: minY + frame.anchorY * height });
  return { x: round2(at.x), y: round2(at.y), scaleX: width / base.width, scaleY: height / base.height, width, height };
}

/** Scales about the anchor, which stays where it is: what typing a size into the property panel does. */
export function resizeKeepingAnchor(frame: Frame, width: number, height: number): Resolved {
  const base = size0(frame);
  const w = Math.max(MIN_SIZE, width);
  const h = Math.max(MIN_SIZE, height);
  return { x: frame.x, y: frame.y, scaleX: w / base.width, scaleY: h / base.height, width: w, height: h };
}

/** The angle in degrees, counter-clockwise, from the anchor to `p`. */
export const angleTo = (frame: Pick<Frame, "x" | "y">, p: Point2): number => (Math.atan2(p.y - frame.y, p.x - frame.x) * 180) / Math.PI;

/** Normalised to -180 < a <= 180. */
export function normalizeAngle(a: number): number {
  const wrapped = ((((a + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 ? 180 : wrapped;
}

/**
 * Rotation about the anchor while the pointer moves from `start` to `pointer`.
 * `step` (degrees) rounds the result to multiples of it, for a held key.
 */
export function rotateByPointer(frame: Frame, start: Point2, pointer: Point2, step?: number): number {
  const turned = frame.rotation + (angleTo(frame, pointer) - angleTo(frame, start));
  const result = step ? Math.round(turned / step) * step : turned;
  return round2(normalizeAngle(result));
}

/** Moves the anchor by (dx, dy), rounded to 0.01 mm. */
export const moveBy = (frame: Pick<Frame, "x" | "y">, dx: number, dy: number): { x: number; y: number } => ({ x: round2(frame.x + dx), y: round2(frame.y + dy) });
