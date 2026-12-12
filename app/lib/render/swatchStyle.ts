import { textureDataUrl } from "./textures";

/** Width of the tile in pixels for a swatch: large enough that the grain of a pattern can be seen in a small dot. */
const SWATCH_TILE_PX = 96;

/**
 * The inline style of a swatch (color dot, texture choice, preview of a new color): the color as
 * the base, and the pattern over it when the texture is one this version knows. A swatch shows a
 * cut-out of the pattern, not the whole tile. The color is data of the user (DESIGN.md section 8).
 */
export function swatchStyle(value: string | null | undefined, texture?: string | null): Record<string, string> {
  const style: Record<string, string> = { backgroundColor: value ?? "transparent" };
  const url = value && texture ? textureDataUrl(texture, value, SWATCH_TILE_PX) : undefined;
  if (url) {
    style.backgroundImage = `url("${url}")`;
    style.backgroundPosition = "center";
  }
  return style;
}
