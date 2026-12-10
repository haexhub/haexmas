import { area, intersection } from "~/lib/geometry/clipperAdapter";
import { contourBounds } from "~/lib/geometry/contour";
import { layerDepths, partDepthRange } from "~/lib/document/depth";
import { centerOf, round2, type Check, type Draft } from "./types";

/** Overlap of the faces below this (mm²) is touching, not lying over each other. */
const MIN_AREA = 1;
/** Overlap in depth below this (mm) is touching. */
const MIN_DEPTH = 0.001;

/**
 * Two parts in the same depth lie over each other (FR-062). Only a hint: parts may overlap on purpose
 * (a part is often cut from a sheet of its own), but then they cannot both be where the design shows them.
 */
export const checkOverlapSameDepth: Check = ({ doc, project, parts }) => {
  const depths = layerDepths(Object.values(doc.layers).filter((l) => l.projectId === project.id));
  const placedAt = parts.flatMap((p) => {
    const range = partDepthRange(p.part, depths);
    return range && p.box && p.valid ? [{ p, range, box: p.box }] : [];
  });
  const out: Draft[] = [];
  for (let i = 0; i < placedAt.length; i++) {
    for (let j = i + 1; j < placedAt.length; j++) {
      const a = placedAt[i]!;
      const b = placedAt[j]!;
      const sameDepth = Math.min(a.range.front, b.range.front) - Math.max(a.range.back, b.range.back) > MIN_DEPTH;
      const boxesMeet = a.box.minX < b.box.maxX && b.box.minX < a.box.maxX && a.box.minY < b.box.maxY && b.box.minY < a.box.maxY;
      if (!sameDepth || !boxesMeet) continue;
      const common = intersection(a.p.placed, b.p.placed);
      const size = area(common);
      const box = contourBounds(common);
      if (size < MIN_AREA || !box) continue;
      const [first, second] = a.p.part.id < b.p.part.id ? [a.p.part, b.p.part] : [b.p.part, a.p.part];
      const at = centerOf(box);
      out.push({
        kind: "overlap_same_depth",
        severity: "hint",
        itemId: first.id,
        at,
        message: `"${first.name}" and "${second.name}" lie over each other in the same depth on ${round2(size)} mm² around (${at.x}, ${at.y}).`,
        data: { name: first.name, other: second.name, otherId: second.id, area: round2(size) },
      });
    }
  }
  return out;
};
