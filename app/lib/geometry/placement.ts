import type { Kontur } from "~/lib/document/types";
import { contourBounds, type Bounds, type Point } from "./contour";

/** How a catalog contour sits in the project plane (data-model.md, parts). Angles in degrees. */
export interface Placement {
  /** Position of the anchor point in the project plane. */
  x: number;
  y: number;
  /** Anchor relative to the contour's bounding box: 0.5/0 is the middle of the bottom edge. */
  anchorX: number;
  anchorY: number;
  /** Counter-clockwise, y up. */
  rotation: number;
  scaleX: number;
  scaleY: number;
  /** Mirrors along the vertical axis, before rotation. */
  mirror: boolean;
}

/** The anchor point in contour space. */
export function anchorPoint(bounds: Bounds, placement: Pick<Placement, "anchorX" | "anchorY">): Point {
  return [
    bounds.minX + (bounds.maxX - bounds.minX) * placement.anchorX,
    bounds.minY + (bounds.maxY - bounds.minY) * placement.anchorY,
  ];
}

/** Maps a point of the contour to the project plane: anchor to origin, scale, mirror, rotate, move. */
export function placePoint(point: Point, anchor: Point, placement: Placement): Point {
  let dx = (point[0] - anchor[0]) * placement.scaleX;
  const dy = (point[1] - anchor[1]) * placement.scaleY;
  if (placement.mirror) dx = -dx;
  const angle = (placement.rotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [placement.x + dx * cos - dy * sin, placement.y + dx * sin + dy * cos];
}

/** The contour in the project plane. A mirror reverses the ring direction, which the even-odd fill ignores. */
export function placeContour(contour: Kontur, placement: Placement): Kontur {
  const bounds = contourBounds(contour);
  if (!bounds) return { rings: [] };
  const anchor = anchorPoint(bounds, placement);
  return {
    rings: contour.rings.map((ring) => ({
      points: ring.points.map((point) => placePoint(point, anchor, placement)),
    })),
  };
}

/** The bounding box of a contour placed with `placement`, or null for an empty contour. */
export function placedBounds(contour: Kontur, placement: Placement): Bounds | null {
  return contourBounds(placeContour(contour, placement));
}

/** The bounding box that contains all the given boxes, or null for none. */
export function unionBounds(boxes: readonly Bounds[]): Bounds | null {
  if (boxes.length === 0) return null;
  const minX = Math.min(...boxes.map((b) => b.minX));
  const minY = Math.min(...boxes.map((b) => b.minY));
  const maxX = Math.max(...boxes.map((b) => b.maxX));
  const maxY = Math.max(...boxes.map((b) => b.maxY));
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

/** Where the bounding box of a part should end up: any of the sides or centers, the rest stays free. */
export interface BoxTarget {
  left?: number;
  right?: number;
  centerX?: number;
  bottom?: number;
  top?: number;
  centerY?: number;
}

/**
 * The anchor position that puts a part's box on `target`. `at0` is the box of the part placed with
 * its anchor at (0, 0), so the answer is a plain shift. A side not named in `target` stays where
 * the anchor `fallback` (default 0, 0) leaves it.
 */
export function positionForBox(at0: Bounds, target: BoxTarget, fallback: { x: number; y: number } = { x: 0, y: 0 }): { x: number; y: number } {
  const x =
    target.left !== undefined ? target.left - at0.minX
    : target.right !== undefined ? target.right - at0.maxX
    : target.centerX !== undefined ? target.centerX - (at0.minX + at0.maxX) / 2
    : fallback.x;
  const y =
    target.bottom !== undefined ? target.bottom - at0.minY
    : target.top !== undefined ? target.top - at0.maxY
    : target.centerY !== undefined ? target.centerY - (at0.minY + at0.maxY) / 2
    : fallback.y;
  return { x, y };
}

export type Edge = "left" | "right" | "top" | "bottom";
export type Align = "left" | "right" | "top" | "bottom" | "center";

/**
 * Next to a box: `edge` is the side of the reference box the new box goes on, `gap` the distance
 * between them, `align` how the two boxes line up along the shared side (default: bottoms or
 * centres, which puts a part standing beside another one on the same base line).
 */
export function boxBeside(reference: Bounds, edge: Edge, gap: number, align?: Align): BoxTarget {
  const target: BoxTarget = {};
  if (edge === "left" || edge === "right") {
    if (edge === "right") target.left = reference.maxX + gap;
    else target.right = reference.minX - gap;
    const a = align ?? "bottom";
    if (a === "top") target.top = reference.maxY;
    else if (a === "center") target.centerY = (reference.minY + reference.maxY) / 2;
    else target.bottom = reference.minY;
  } else {
    if (edge === "top") target.bottom = reference.maxY + gap;
    else target.top = reference.minY - gap;
    const a = align ?? "center";
    if (a === "left") target.left = reference.minX;
    else if (a === "right") target.right = reference.maxX;
    else target.centerX = (reference.minX + reference.maxX) / 2;
  }
  return target;
}

/** Inside a box (the build space): `side` is where it sits, `offset` the distance from that side; the other axis is centred. */
export function boxInside(space: Bounds, side: "center" | "left" | "right" | "top" | "bottom", offset: number): BoxTarget {
  const centerX = (space.minX + space.maxX) / 2;
  const centerY = (space.minY + space.maxY) / 2;
  switch (side) {
    case "center":
      return { centerX, centerY };
    case "left":
      return { left: space.minX + offset, centerY };
    case "right":
      return { right: space.maxX - offset, centerY };
    case "bottom":
      return { bottom: space.minY + offset, centerX };
    case "top":
      return { top: space.maxY - offset, centerX };
  }
}
