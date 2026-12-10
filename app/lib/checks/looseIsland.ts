import { centerOf, type Check, type Draft } from "./types";
import { nestRings, ringBounds, type Point } from "~/lib/geometry/contour";

/**
 * A piece of material that lies in a hole and touches nothing falls out when cut: an outer ring inside
 * the hole of another ring of the same part (nesting depth 2, 4, ...) (FR-062, scenario 3 of US5).
 */
export const checkLooseIsland: Check = ({ parts }) => {
  const out: Draft[] = [];
  for (const { part, placed, valid } of parts) {
    if (!valid) continue;
    for (const node of nestRings(part.fassung.contour)) {
      if (node.depth < 2 || node.depth % 2 !== 0) continue;
      const ring = placed.rings[node.index];
      if (!ring) continue;
      const at = centerOf(ringBounds(ring.points as Point[]));
      out.push({
        kind: "loose_island",
        severity: "error",
        itemId: part.id,
        at,
        message: `"${part.name}" has a loose island at (${at.x}, ${at.y}): a piece inside a hole that is joined to nothing and would fall out when cut.`,
        data: { name: part.name },
      });
    }
  }
  return out;
};
