import { svgDataUrl } from "~/lib/catalog/previewUrl";
import { patternSvg, textureOf } from "./textures";

const FOOT = 'fill="currentColor"';
const TILE_PATTERN = "tile-texture";

const attr = (text: string): string => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/**
 * The stored preview of a catalog part (`fill="currentColor"`, in millimetres) in the color and
 * texture of a variant, as an image source for a tile (research R8). The stored preview stays as
 * it is; the pattern keeps its size in millimetres, so a small part shows a cut-out of it. A preview
 * without the foot to replace is returned as it is, an empty one stays empty.
 */
export function tilePicture(previewSvg: string, color: string, texture?: string | null): string {
  if (previewSvg === "") return "";
  if (!previewSvg.includes(FOOT)) return svgDataUrl(previewSvg);
  const pattern = texture && textureOf(texture) ? patternSvg(texture, color, TILE_PATTERN) : undefined;
  const fill = pattern ? `fill="url(#${TILE_PATTERN})"` : `fill="${attr(color)}"`;
  let svg = previewSvg.split(FOOT).join(fill);
  if (pattern) svg = svg.replace(/^(<svg[^>]*>)/, `$1<defs>${pattern}</defs>`);
  return svgDataUrl(svg);
}
