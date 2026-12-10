import { area, difference } from "~/lib/geometry/clipperAdapter";
import { contourBounds } from "~/lib/geometry/contour";
import type { Kontur } from "~/lib/document/types";
import { centerOf, round2, type Check, type Draft } from "./types";

/** Closer to the edge than this is on it (mm). */
const EDGE = 0.005;
/** Less area than this outside is a rounding artefact (mm²). */
const MIN_OUTSIDE = 0.01;

/** A part reaches out of the build space, wholly or in part (FR-062). Without a build space there is nothing to leave. */
export const checkOutsideBounds: Check = ({ project, parts }) => {
  const { boundsW: w, boundsH: h } = project;
  if (w === null || h === null) return [];
  const space: Kontur = { rings: [{ points: [[0, 0], [w, 0], [w, h], [0, h]] }] };
  const out: Draft[] = [];
  for (const { part, placed, box, valid } of parts) {
    if (!valid || !box) continue;
    if (box.minX >= -EDGE && box.minY >= -EDGE && box.maxX <= w + EDGE && box.maxY <= h + EDGE) continue;
    const outside = difference(placed, space);
    const outsideBox = contourBounds(outside);
    if (!outsideBox || area(outside) < MIN_OUTSIDE) continue;
    const over = round2(Math.max(-box.minX, -box.minY, box.maxX - w, box.maxY - h));
    const at = centerOf(outsideBox);
    out.push({
      kind: "outside_bounds",
      severity: "error",
      itemId: part.id,
      at,
      message: `"${part.name}" reaches up to ${over} mm outside the build space (${round2(w)} x ${round2(h)} mm), at (${at.x}, ${at.y}).`,
      data: { name: part.name, over, width: round2(w), height: round2(h) },
    });
  }
  return out;
};
