import type { Kontur } from "~/lib/document/types";
import { invalid } from "~/lib/commands/errors";
import type { Point } from "~/lib/geometry/contour";

export type ShapeSpec = {
  kind: "rect" | "ellipse" | "polygon";
  width: number;
  height: number;
  /** Only for `polygon`: a regular polygon with this many corners, inscribed in the ellipse of the given size. */
  sides?: number;
};

const MIN_SEGMENTS = 16;
const MAX_SEGMENTS = 720;

/** Corners needed so that no point of the curve is further than `deviation` from the polygon. */
export function ellipseSegments(radius: number, deviation: number): number {
  if (deviation >= radius) return MIN_SEGMENTS;
  const n = Math.ceil(Math.PI / Math.acos(1 - deviation / radius));
  return Math.min(MAX_SEGMENTS, Math.max(MIN_SEGMENTS, n));
}

function ring(count: number, rx: number, ry: number): Point[] {
  // Counter-clockwise, starting at the top so that a polygon stands on a flat edge when it can.
  return Array.from({ length: count }, (_, k): Point => {
    const angle = Math.PI / 2 + (2 * Math.PI * k) / count;
    return [rx + rx * Math.cos(angle), ry + ry * Math.sin(angle)];
  });
}

/** A basic shape as a contour in millimetres, origin bottom left. */
export function shapeContour(shape: ShapeSpec, maxDeviation: number): Kontur {
  const { width, height } = shape;
  if (!(width > 0)) throw invalid(`width must be greater than 0, got ${width}.`, "args.shape.width");
  if (!(height > 0)) throw invalid(`height must be greater than 0, got ${height}.`, "args.shape.height");
  switch (shape.kind) {
    case "rect":
      return { rings: [{ points: [[0, 0], [width, 0], [width, height], [0, height]] }] };
    case "ellipse":
      return { rings: [{ points: ring(ellipseSegments(Math.max(width, height) / 2, maxDeviation), width / 2, height / 2) }] };
    case "polygon": {
      const sides = shape.sides;
      if (sides === undefined || !Number.isInteger(sides) || sides < 3) {
        throw invalid("A polygon needs sides, a whole number of at least 3.", "args.shape.sides");
      }
      return { rings: [{ points: ring(sides, width / 2, height / 2) }] };
    }
  }
}
