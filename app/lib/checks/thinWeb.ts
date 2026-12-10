import { difference, intersection, offset, area } from "~/lib/geometry/clipperAdapter";
import { nestRings, ringArea, ringBounds, type Point } from "~/lib/geometry/contour";
import type { Kontur } from "~/lib/document/types";
import { centerOf, round2, type Check, type Draft } from "./types";

/** A web may be this much (mm) narrower than the minimum before it counts: Clipper works in micrometres. */
const TOLERANCE = 0.002;
/** Resolution of the width in the message (mm). */
const STEP = 0.1;
/** Pieces smaller than this (mm²) are corner rounding, not a web. */
const MIN_AREA = 0.02;
/** Sharp corners come back in full when the contour grows again; 10 keeps tips down to about 11 degrees. */
const MITER = 10;

/**
 * Pieces thinner than twice this (mm) are not a web but the rounding of the geometry library (it works in micrometres and
 * the polygon of a curve or a star tip never comes back exactly); a long edge would otherwise leave a hair of area.
 */
const SLIVER = 0.01;

/** What a ball of radius `r` cannot reach when it rolls inside the contour: the contour minus its opening, without hairs. */
function lost(contour: Kontur, r: number): Kontur {
  const gone = difference(contour, offset(offset(contour, -r, "miter", MITER), r, "miter", MITER));
  return offset(offset(gone, -SLIVER, "miter", MITER), SLIVER, "miter", MITER);
}

/** The outer rings of a contour as pieces of their own, with the area they enclose. */
function pieces(contour: Kontur): { kontur: Kontur; box: ReturnType<typeof ringBounds> }[] {
  return nestRings(contour)
    .filter((n) => n.depth % 2 === 0)
    .map((n) => contour.rings[n.index]!)
    .filter((ring) => Math.abs(ringArea(ring.points as Point[])) >= MIN_AREA)
    .map((ring) => ({ kontur: { rings: [ring] }, box: ringBounds(ring.points as Point[]) }));
}

/**
 * A web narrower than the minimum (FR-062, FR-063): the contour is shrunk by half the minimum and grown
 * again; what does not come back is too thin. The width is found by trying ever wider openings in steps
 * of 0.1 mm until the piece is gone. The minimum is the one of the material, else the one of the project.
 */
export const checkThinWeb: Check = ({ project, parts }) => {
  const out: Draft[] = [];
  for (const { part, placed, valid } of parts) {
    if (!valid) continue;
    const minimum = part.fassung.material.minWeb ?? project.minWeb;
    if (!(minimum > 0)) continue;
    const found = pieces(lost(placed, minimum / 2 - TOLERANCE / 2));
    if (found.length === 0) continue;

    const widths = new Map<number, number>();
    const cache = new Map<number, Kontur>();
    for (let step = 1; step * STEP <= minimum + 1e-9 && widths.size < found.length; step++) {
      const width = round2(step * STEP);
      const gone = lost(placed, width / 2 + TOLERANCE / 2);
      cache.set(step, gone);
      found.forEach((piece, i) => {
        if (!widths.has(i) && area(intersection(piece.kontur, gone)) >= MIN_AREA) widths.set(i, width);
      });
    }
    found.forEach((piece, i) => {
      const width = widths.get(i) ?? round2(minimum);
      const at = centerOf(piece.box);
      out.push({
        kind: "thin_web",
        severity: "error",
        itemId: part.id,
        at,
        message: `"${part.name}" has a web at (${at.x}, ${at.y}) that is only about ${width} mm wide; the minimum for ${part.fassung.material.name} is ${round2(minimum)} mm.`,
        data: { name: part.name, width, minimum: round2(minimum), material: part.fassung.material.name },
      });
    });
  }
  return out;
};
