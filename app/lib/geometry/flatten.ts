import type { Point } from "./contour";

/**
 * Turn Bézier curves into line segments whose distance from the curve stays below `tolerance`
 * (millimetres, FR-037). Subdivision stops when the control points are flat enough: the curve
 * deviates from its chord by at most 3/4 (cubic) or 1/2 (quadratic) of the largest control-point
 * distance, so the bound is conservative and holds, not just on average.
 */

const MAX_DEPTH = 18;

function distanceToLine(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = Math.hypot(dx, dy);
  if (length === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  return Math.abs(dx * (a[1] - p[1]) - (a[0] - p[0]) * dy) / length;
}

const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** Points after `p0`, ending exactly on `p3`. */
export function flattenCubic(p0: Point, p1: Point, p2: Point, p3: Point, tolerance: number): Point[] {
  const out: Point[] = [];
  const walk = (a: Point, b: Point, c: Point, d: Point, depth: number) => {
    const flat = 0.75 * Math.max(distanceToLine(b, a, d), distanceToLine(c, a, d)) <= tolerance;
    if (flat || depth >= MAX_DEPTH) {
      out.push(d);
      return;
    }
    const ab = mid(a, b);
    const bc = mid(b, c);
    const cd = mid(c, d);
    const abc = mid(ab, bc);
    const bcd = mid(bc, cd);
    const m = mid(abc, bcd);
    walk(a, ab, abc, m, depth + 1);
    walk(m, bcd, cd, d, depth + 1);
  };
  walk(p0, p1, p2, p3, 0);
  return out;
}

export function flattenQuad(p0: Point, p1: Point, p2: Point, tolerance: number): Point[] {
  const out: Point[] = [];
  const walk = (a: Point, b: Point, c: Point, depth: number) => {
    if (0.5 * distanceToLine(b, a, c) <= tolerance || depth >= MAX_DEPTH) {
      out.push(c);
      return;
    }
    const ab = mid(a, b);
    const bc = mid(b, c);
    const m = mid(ab, bc);
    walk(a, ab, m, depth + 1);
    walk(m, bc, c, depth + 1);
  };
  walk(p0, p1, p2, 0);
  return out;
}
