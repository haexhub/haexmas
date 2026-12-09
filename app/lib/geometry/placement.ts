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
