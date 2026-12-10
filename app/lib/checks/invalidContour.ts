import { contourBounds, validateContour, type Point } from "~/lib/geometry/contour";
import { anchorPoint, placePoint } from "~/lib/geometry/placement";
import { round2, type Check, type Draft } from "./types";

/** A contour that crosses itself or encloses no area cannot be cut (FR-062). The other geometry checks skip such a part. */
export const checkInvalidContour: Check = ({ parts }) => {
  const out: Draft[] = [];
  for (const { part, valid } of parts) {
    if (valid) continue;
    const problem = validateContour(part.fassung.contour);
    if (!problem) continue;
    const base = contourBounds(part.fassung.contour);
    const known = base && [base.minX, base.minY, base.maxX, base.maxY].every(Number.isFinite) && problem.at.every(Number.isFinite);
    const [x, y]: Point = known ? placePoint(problem.at, anchorPoint(base, part), part) : [part.x, part.y];
    out.push({
      kind: "invalid_contour",
      severity: "error",
      itemId: part.id,
      at: { x: round2(x), y: round2(y) },
      message: `The contour of "${part.name}" is not valid: ${problem.message}`,
      data: { name: part.name, reason: problem.kind },
    });
  }
  return out;
};
