import { contourBounds } from "~/lib/geometry/contour";
import { partAt, round2, type Check, type Draft } from "./types";

/** Tolerance when comparing sizes (mm). */
const EPS = 0.01;

/**
 * A part does not fit on the sheet of its material (FR-062). The part is measured as it is cut, so
 * its rotation in the design does not matter; on the sheet it may lie rotated by 90 degrees.
 * Only a material with a sheet format is checked.
 */
export const checkSheetFormat: Check = ({ parts }) => {
  const out: Draft[] = [];
  for (const p of parts) {
    const sheet = p.part.fassung.material.sheet;
    const base = contourBounds(p.part.fassung.contour);
    if (!sheet || !base || !p.valid) continue;
    const w = base.width * Math.abs(p.part.scaleX);
    const h = base.height * Math.abs(p.part.scaleY);
    const fits = (w <= sheet.width + EPS && h <= sheet.height + EPS) || (w <= sheet.height + EPS && h <= sheet.width + EPS);
    if (fits) continue;
    const data = { name: p.part.name, width: round2(w), height: round2(h), sheetWidth: round2(sheet.width), sheetHeight: round2(sheet.height), material: p.part.fassung.material.name };
    out.push({
      kind: "sheet_format",
      severity: "error",
      itemId: p.part.id,
      at: partAt(p),
      message: `"${data.name}" is ${data.width} x ${data.height} mm and does not fit on a sheet of ${data.material} (${data.sheetWidth} x ${data.sheetHeight} mm), not even turned by 90 degrees.`,
      data,
    });
  }
  return out;
};
