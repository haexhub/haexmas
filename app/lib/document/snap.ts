import type { Bounds } from "~/lib/geometry/contour";

/** A line shown while a part snaps to something: x or y, where, and how far it reaches. */
export interface Guide {
  axis: "x" | "y";
  at: number;
  from: number;
  to: number;
}

export interface SnapOptions {
  /** Grid in mm; 0 or undefined turns the grid off. */
  grid?: number;
  /** How far away something may be and still pull, in mm (the view turns pixels into mm). */
  tolerance: number;
  /** Boxes of the other parts and of the build space to line up with. */
  targets: readonly Pick<Bounds, "minX" | "minY" | "maxX" | "maxY">[];
  /** The key that switches snapping off for one move. */
  disabled?: boolean;
}

export interface SnapResult {
  dx: number;
  dy: number;
  guides: Guide[];
}

type Box = Pick<Bounds, "minX" | "minY" | "maxX" | "maxY">;

interface Pull {
  delta: number;
  guide?: { at: number; from: number; to: number };
}

/** The best pull along one axis: the smallest move that brings an edge or the middle of `box` onto a target, else onto the grid. */
function pullAxis(box: Box, axis: "x" | "y", options: SnapOptions): Pull | null {
  const lo = axis === "x" ? box.minX : box.minY;
  const hi = axis === "x" ? box.maxX : box.maxY;
  const mine = [lo, (lo + hi) / 2, hi];
  const crossLo = axis === "x" ? box.minY : box.minX;
  const crossHi = axis === "x" ? box.maxY : box.maxX;

  let best: Pull | null = null;
  for (const target of options.targets) {
    const tlo = axis === "x" ? target.minX : target.minY;
    const thi = axis === "x" ? target.maxX : target.maxY;
    const tcLo = axis === "x" ? target.minY : target.minX;
    const tcHi = axis === "x" ? target.maxY : target.maxX;
    for (const at of [tlo, (tlo + thi) / 2, thi]) {
      for (const value of mine) {
        const delta = at - value;
        if (Math.abs(delta) > options.tolerance || (best && Math.abs(delta) >= Math.abs(best.delta))) continue;
        best = { delta, guide: { at, from: Math.min(crossLo, tcLo), to: Math.max(crossHi, tcHi) } };
      }
    }
  }
  if (best) return best;

  const grid = options.grid;
  if (grid && grid > 0) {
    for (const value of [lo, hi]) {
      const delta = Math.round(value / grid) * grid - value;
      if (Math.abs(delta) <= options.tolerance && (!best || Math.abs(delta) < Math.abs(best.delta))) best = { delta };
    }
  }
  return best;
}

/** How far to move `box` so that it snaps, and the guide lines to draw. Snapping to parts and the build space wins over the grid. */
export function snapMove(box: Box, options: SnapOptions): SnapResult {
  if (options.disabled) return { dx: 0, dy: 0, guides: [] };
  const px = pullAxis(box, "x", options);
  const py = pullAxis(box, "y", options);
  const guides: Guide[] = [];
  if (px?.guide) guides.push({ axis: "x", ...px.guide });
  if (py?.guide) guides.push({ axis: "y", ...py.guide });
  return { dx: px?.delta ?? 0, dy: py?.delta ?? 0, guides };
}
