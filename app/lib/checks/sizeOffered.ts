import { contourBounds } from "~/lib/geometry/contour";
import { partAt, round2, type Check, type Draft } from "./types";

/** The size of a part is that of its variant when it is within this of a size offered (mm), the same as the property panel. */
const EPS = 0.05;

const text = (w: number, h: number): string => `${round2(w)} x ${round2(h)} mm`;

/**
 * A size the variant does not offer: not in the list of fixed sizes, or beyond the limits of free scaling
 * (FR-026, FR-062). It never stops saving; it is reported here.
 */
export const checkSizeNotOffered: Check = ({ parts }) => {
  const out: Draft[] = [];
  for (const p of parts) {
    const size = p.part.fassung.size;
    const base = contourBounds(p.part.fassung.contour);
    if (!base || !p.valid) continue;
    const w = base.width * Math.abs(p.part.scaleX);
    const h = base.height * Math.abs(p.part.scaleY);
    let why: string | null = null;
    if (size.mode === "fixed") {
      const sizes = size.sizes ?? [];
      if (sizes.length > 0 && !sizes.some(([sw, sh]) => Math.abs(sw - w) <= EPS && Math.abs(sh - h) <= EPS)) {
        why = `It is ${text(w, h)}; the variant offers ${sizes.map(([sw, sh]) => text(sw, sh)).join(", ")}.`;
      }
    } else {
      if (size.min && (w < size.min.w - EPS || h < size.min.h - EPS)) why = `It is ${text(w, h)}, smaller than the minimum ${text(size.min.w, size.min.h)} of the variant.`;
      else if (size.max && (w > size.max.w + EPS || h > size.max.h + EPS)) why = `It is ${text(w, h)}, larger than the maximum ${text(size.max.w, size.max.h)} of the variant.`;
    }
    if (!why) continue;
    out.push({
      kind: "size_not_offered",
      severity: "error",
      itemId: p.part.id,
      at: partAt(p),
      message: `"${p.part.name}" has a size its variant does not offer. ${why}`,
      data: { name: p.part.name, width: round2(w), height: round2(h) },
    });
  }
  return out;
};
