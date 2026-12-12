import { CommandError, invalid } from "~/lib/commands/errors";
import type { Doc, Kontur } from "~/lib/document/types";
import type { Bounds } from "~/lib/geometry/contour";
import { simplifyRing } from "~/lib/geometry/simplify";
import { buildScene, contourToPath, type SceneItem } from "./scene";
import { patternId, patternSvg } from "./textures";

/**
 * The picture an agent gets from `get_preview` (contracts/tools.md, research R7): the front view
 * as SVG text in millimetres, one group per layer from back to front, colour and opacity of each
 * part's Fassung. A drawing with too many points is simplified step by step (Douglas-Peucker with
 * a growing tolerance) until it fits, and the answer says how far it moved the outline.
 */

/** The text of the SVG stays below this many bytes (contracts/tools.md). */
export const PREVIEW_MAX_BYTES = 48 * 1024;

/** Tolerances to try in mm, from none to coarse. The last step also drops decimals. */
const TOLERANCES = [0, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10];

export interface PreviewOptions {
  /** Layers to show. Default: all visible ones. */
  layers?: readonly string[];
  /** The section in mm. Default: the build space, else the extent of the parts. */
  region?: { x: number; y: number; width: number; height: number };
  /** Only these parts (an object id brings its parts). */
  ids?: readonly string[];
  maxBytes?: number;
}

export interface Preview {
  svg: string;
  bounds: { x: number; y: number; width: number; height: number };
  items: { id: string; bbox: { minX: number; minY: number; maxX: number; maxY: number } }[];
  /** The largest distance in mm the drawn outline may be off from the true one; 0 when nothing was simplified. */
  simplifiedTo: number;
  /**
   * Only present when a part has a texture: `kept` when the patterns are drawn, `dropped` when the
   * drawing was too large with them and shows the plain colors instead (FR-020).
   */
  textures?: "kept" | "dropped";
}

const bytes = (text: string): number => new TextEncoder().encode(text).length;
const round = (n: number, decimals = 2): number => Number(n.toFixed(decimals));

const escapeXml = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function simplified(contour: Kontur, tolerance: number): Kontur {
  if (tolerance === 0) return contour;
  return { rings: contour.rings.map((ring) => ({ points: simplifyRing(ring.points, tolerance) })) };
}

function intersects(a: Bounds, region: { x: number; y: number; width: number; height: number }): boolean {
  return a.maxX >= region.x && a.minX <= region.x + region.width && a.maxY >= region.y && a.minY <= region.y + region.height;
}

function draw(
  layers: { id: string; name: string; items: SceneItem[] }[],
  view: { x: number; y: number; width: number; height: number },
  tolerance: number,
  decimals: number,
  withTextures: boolean,
): string {
  const flip = round(2 * view.y + view.height, 4);
  const patterns = new Map<string, string>();
  const groups = layers
    .map((layer) => {
      const paths = layer.items
        .map((item) => {
          const d = contourToPath(simplified(item.contour, tolerance), decimals);
          const opacity = item.opacity === 1 ? "" : ` fill-opacity="${item.opacity}"`;
          let fill = escapeXml(item.color);
          if (withTextures && item.texture) {
            const id = patternId(item.texture, item.color);
            if (!patterns.has(id)) patterns.set(id, patternSvg(item.texture, item.color, id) ?? "");
            fill = `url(#${id})`;
          }
          return `<path id="part-${escapeXml(item.id)}" d="${d}" fill="${fill}"${opacity} fill-rule="evenodd"/>`;
        })
        .join("");
      return `<g id="layer-${escapeXml(layer.id)}" data-name="${escapeXml(layer.name)}">${paths}</g>`;
    })
    .join("");
  // The document has y up, SVG has y down: mirror the drawing about the middle of the view.
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${round(view.x, 4)} ${round(view.y, 4)} ${round(view.width, 4)} ${round(view.height, 4)}" ` +
    `width="${round(view.width, 2)}mm" height="${round(view.height, 2)}mm">` +
    (patterns.size > 0 ? `<defs>${[...patterns.values()].join("")}</defs>` : "") +
    `<g transform="translate(0 ${flip}) scale(1 -1)">${groups}</g></svg>`
  );
}

export function renderPreview(doc: Doc, projectId: string, options: PreviewOptions = {}): Preview {
  const project = doc.projects[projectId];
  if (!project) throw new CommandError({ code: "not_found", message: `There is no project "${projectId}".`, path: "project" });
  const scene = buildScene(doc, projectId);

  const knownLayers = Object.values(doc.layers).filter((l) => l.projectId === projectId);
  options.layers?.forEach((id, i) => {
    if (!knownLayers.some((l) => l.id === id)) {
      throw new CommandError({ code: "not_found", message: `There is no layer "${id}" in this project.`, path: `layers[${i}]`, validValues: knownLayers.map((l) => l.id) });
    }
  });
  options.ids?.forEach((id, i) => {
    const known = doc.parts[id]?.projectId === projectId || doc.objects[id]?.projectId === projectId;
    if (!known) throw new CommandError({ code: "not_found", message: `There is no part or object "${id}" in this project.`, path: `ids[${i}]` });
  });
  const region = options.region;
  if (region && !(region.width > 0 && region.height > 0)) throw invalid("region needs a width and a height greater than 0.", "region");

  const wantedIds = options.ids ? new Set(options.ids) : null;
  const wantedLayers = options.layers ? new Set(options.layers) : null;
  const chosen = scene.items.filter(
    (item) =>
      (wantedLayers === null || wantedLayers.has(item.layerId)) &&
      (wantedIds === null || wantedIds.has(item.id) || (item.objectId !== null && wantedIds.has(item.objectId))) &&
      (region === undefined || intersects(item.bounds, region)),
  );

  let view = region;
  if (!view && project.boundsW !== null && project.boundsH !== null) view = { x: 0, y: 0, width: project.boundsW, height: project.boundsH };
  if (!view && chosen.length > 0) {
    const minX = Math.min(...chosen.map((i) => i.bounds.minX));
    const minY = Math.min(...chosen.map((i) => i.bounds.minY));
    const maxX = Math.max(...chosen.map((i) => i.bounds.maxX));
    const maxY = Math.max(...chosen.map((i) => i.bounds.maxY));
    view = { x: minX, y: minY, width: Math.max(maxX - minX, 1), height: Math.max(maxY - minY, 1) };
  }
  view ??= { x: 0, y: 0, width: 100, height: 100 };

  const layers = scene.layers
    .filter((layer) => wantedLayers === null || wantedLayers.has(layer.id))
    .map((layer) => ({ id: layer.id, name: layer.name, items: chosen.filter((item) => item.layerId === layer.id) }));

  const limit = options.maxBytes ?? PREVIEW_MAX_BYTES;
  const textured = chosen.some((item) => item.texture);
  let svg = "";
  let used = 0;
  let kept = true;
  for (const tolerance of TOLERANCES) {
    used = tolerance;
    svg = draw(layers, view, tolerance, tolerance >= 2 ? 1 : 3, true);
    if (bytes(svg) <= limit) break;
  }
  // Still too large: the patterns go before the drawing is refused (FR-020).
  if (bytes(svg) > limit && textured) {
    kept = false;
    svg = draw(layers, view, used, used >= 2 ? 1 : 3, false);
  }
  if (bytes(svg) > limit) {
    throw new CommandError({
      code: "too_large",
      message: `The drawing does not fit into ${Math.round(limit / 1024)} KiB even simplified to ${used} mm. Ask for fewer layers or parts (layers, ids) or a region.`,
      path: "layers",
    });
  }

  return {
    svg,
    bounds: { x: round(view.x), y: round(view.y), width: round(view.width), height: round(view.height) },
    items: chosen.map((item) => ({
      id: item.id,
      bbox: { minX: round(item.bounds.minX), minY: round(item.bounds.minY), maxX: round(item.bounds.maxX), maxY: round(item.bounds.maxY) },
    })),
    simplifiedTo: used,
    ...(textured ? { textures: kept ? ("kept" as const) : ("dropped" as const) } : {}),
  };
}
