import { contourBounds } from "~/lib/geometry/contour";
import type { Part } from "~/lib/document/types";
import { partAt, round2, type Check, type Draft } from "./types";

/** Tolerance when comparing sizes (mm). */
const EPS = 0.01;

export interface SheetFit {
  /** The size of the part as cut, in mm. */
  width: number;
  height: number;
  sheet: { width: number; height: number };
  material: string;
  fits: boolean;
}

/** Whether a part fits on the sheet of its material, or null when the material has no sheet format (or the part no shape). */
export function sheetFit(part: Pick<Part, "fassung" | "scaleX" | "scaleY">): SheetFit | null {
  const sheet = part.fassung.material.sheet;
  const base = contourBounds(part.fassung.contour);
  if (!sheet || !base) return null;
  const width = base.width * Math.abs(part.scaleX);
  const height = base.height * Math.abs(part.scaleY);
  const fits = (width <= sheet.width + EPS && height <= sheet.height + EPS) || (width <= sheet.height + EPS && height <= sheet.width + EPS);
  return { width, height, sheet: { width: sheet.width, height: sheet.height }, material: part.fassung.material.name, fits };
}

/**
 * A part does not fit on the sheet of its material (FR-062). The part is measured as it is cut, so
 * its rotation in the design does not matter; on the sheet it may lie rotated by 90 degrees.
 * Only a material with a sheet format is checked.
 */
export const checkSheetFormat: Check = ({ parts }) => {
  const out: Draft[] = [];
  for (const p of parts) {
    const fit = p.valid ? sheetFit(p.part) : null;
    if (!fit || fit.fits) continue;
    const data = { name: p.part.name, width: round2(fit.width), height: round2(fit.height), sheetWidth: round2(fit.sheet.width), sheetHeight: round2(fit.sheet.height), material: fit.material };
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
