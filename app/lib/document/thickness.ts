/**
 * Thickness of parts (FR-010, FR-011): a part has the thickness of its layer unless it has one of its own. Nothing
 * is copied, so a change of the layer's thickness reaches every part without a thickness of its own.
 */

/** The thickest plate the design accepts, in mm. Catches a slip like 40 for 4 before it shapes the whole depth. */
export const MAX_THICKNESS = 100;

export const isThickness = (value: number): boolean => Number.isFinite(value) && value > 0 && value <= MAX_THICKNESS;

/** The thickness of a part in mm: its own, else the one of its layer; null when it has neither (no layer). */
export function partThickness(part: { ownThickness?: number | null }, layer: { thickness: number } | null | undefined): number | null {
  return part.ownThickness ?? layer?.thickness ?? null;
}
