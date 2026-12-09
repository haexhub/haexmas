/**
 * Sizes as the user types them: "40x30, 60x45" or "40 × 30; 60 × 45" (mm). The variant editor
 * shows and reads fixed sizes this way.
 */

const PAIR = /^\s*(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*$/i;
const toNumber = (text: string): number => Number(text.replace(",", "."));

/** The sizes in `text`, or the first piece that is not "width x height" so the field can name it. */
export function parseSizes(text: string): { sizes: [number, number][]; bad?: string } {
  const pieces = text.split(/[;\n]|,(?!\d)/).map((p) => p.trim()).filter(Boolean);
  const sizes: [number, number][] = [];
  for (const piece of pieces) {
    const match = PAIR.exec(piece);
    if (!match) return { sizes, bad: piece };
    const size: [number, number] = [toNumber(match[1]!), toNumber(match[2]!)];
    if (!(size[0] > 0 && size[1] > 0)) return { sizes, bad: piece };
    sizes.push(size);
  }
  return { sizes };
}

export const formatSizes = (sizes: readonly (readonly [number, number])[]): string =>
  sizes.map(([w, h]) => `${Number(w.toFixed(2))} × ${Number(h.toFixed(2))}`).join("; ");

/** A positive number from a field, or null for an empty field; NaN-free so the caller can tell the two apart. */
export function parseMm(text: string): number | null | "bad" {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const value = toNumber(trimmed);
  return Number.isFinite(value) && value > 0 ? value : "bad";
}
