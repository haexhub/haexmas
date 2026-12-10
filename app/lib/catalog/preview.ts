import type { Kontur } from "~/lib/document/types";
import { contourBounds, type Point } from "~/lib/geometry/contour";
import { simplifyRing } from "~/lib/geometry/simplify";
import { contourToPath } from "~/lib/render/scene";

/** The preview stays under this many characters: it is a column in every catalog row. */
const MAX_PREVIEW_CHARS = 6000;

/**
 * A small SVG drawing of a contour for catalog tiles. It fills with `currentColor`, so the tile
 * decides the color. Ring points are thinned until the text is short enough.
 */
export function makePreview(contour: Kontur): string {
  const bounds = contourBounds(contour);
  if (!bounds || bounds.width === 0 || bounds.height === 0) return "";
  const { width, height } = bounds;
  const size = Math.max(width, height);
  const build = (tolerance: number): string => {
    const thinned: Kontur = {
      rings: contour.rings.map((ring) => ({ points: simplifyRing(ring.points as Point[], tolerance) })),
    };
    const d = contourToPath(thinned, 2);
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${num(width)} ${num(height)}">` +
      `<path transform="matrix(1 0 0 -1 ${num(-bounds.minX)} ${num(height + bounds.minY)})" ` +
      `d="${d}" fill="currentColor" fill-rule="evenodd"/></svg>`
    );
  };
  let tolerance = size / 400;
  let svg = build(tolerance);
  while (svg.length > MAX_PREVIEW_CHARS && tolerance < size) {
    tolerance *= 2;
    svg = build(tolerance);
  }
  return svg;
}

const num = (n: number): string => String(Number(n.toFixed(2)));

/**
 * The preview of a group of parts: each part is its own path, so parts that overlap in the front view
 * fill instead of cancelling each other out (the even-odd rule works within a part, not across them).
 */
export function makeGroupPreview(parts: readonly Kontur[]): string {
  const all: Kontur = { rings: parts.flatMap((k) => k.rings) };
  const bounds = contourBounds(all);
  if (!bounds || bounds.width === 0 || bounds.height === 0) return "";
  const { width, height } = bounds;
  const size = Math.max(width, height);
  const build = (tolerance: number): string => {
    const paths = parts.map((k) => {
      const thinned: Kontur = { rings: k.rings.map((ring) => ({ points: simplifyRing(ring.points as Point[], tolerance) })) };
      return `<path d="${contourToPath(thinned, 2)}" fill="currentColor" fill-rule="evenodd"/>`;
    });
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${num(width)} ${num(height)}">` +
      `<g transform="matrix(1 0 0 -1 ${num(-bounds.minX)} ${num(height + bounds.minY)})">${paths.join("")}</g></svg>`
    );
  };
  let tolerance = size / 400;
  let svg = build(tolerance);
  while (svg.length > MAX_PREVIEW_CHARS && tolerance < size) {
    tolerance *= 2;
    svg = build(tolerance);
  }
  return svg;
}
