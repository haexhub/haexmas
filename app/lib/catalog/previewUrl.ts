/**
 * The preview SVG of a catalog part as a CSS mask: the tile paints the shape in its own text color,
 * so the preview follows the theme without the SVG text ever being put into the page as markup.
 */
export function previewMask(svg: string): string {
  return svg === "" ? "none" : `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
