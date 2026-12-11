import { layerDepths, partDepthRange } from "~/lib/document/depth";
import type { Doc, Kontur, Transparency } from "~/lib/document/types";
import { contourBounds, type Bounds } from "~/lib/geometry/contour";
import { placeContour } from "~/lib/geometry/placement";
import { textureOf } from "./textures";

/** Opacity of each transparency step of a colour (research R14, US6). */
export const OPACITY: Record<Transparency, number> = {
  opaque: 1,
  translucent: 0.55,
  clear: 0.25,
};

export interface SceneItem {
  id: string;
  objectId: string | null;
  layerId: string;
  /** Depth of the back face; items are ordered by it, back to front. */
  depth: number;
  color: string;
  /** Key of a texture this version knows, drawn over `color`. Missing: a plain color (also for a key it does not know). */
  texture?: string;
  opacity: number;
  /** The contour in the project plane, millimetres, y up. */
  contour: Kontur;
  bounds: Bounds;
  locked: boolean;
}

export interface SceneLayer {
  id: string;
  name: string;
  depth: number;
  thickness: number;
}

export interface Scene {
  /** Visible layers, back to front. */
  layers: SceneLayer[];
  /** Visible parts, back to front. */
  items: SceneItem[];
}

/**
 * The visible parts of one project, back to front. A part is shown when it is visible itself, its
 * layer is visible and its object (if any) is visible. Parts without a known layer are left out:
 * the front view has no depth for them (they show up in the checks instead).
 */
export function buildScene(doc: Doc, projectId: string): Scene {
  const layers = Object.values(doc.layers).filter((layer) => layer.projectId === projectId);
  const depths = layerDepths(layers);
  const visibleLayers = new Set(layers.filter((layer) => layer.visible).map((layer) => layer.id));

  const items: SceneItem[] = [];
  for (const part of Object.values(doc.parts)) {
    if (part.projectId !== projectId || !part.visible) continue;
    if (part.layerId === null || !visibleLayers.has(part.layerId)) continue;
    if (part.objectId !== null && doc.objects[part.objectId]?.visible === false) continue;
    const range = partDepthRange(part, depths);
    if (!range) continue;
    const contour = placeContour(part.fassung.contour, part);
    const bounds = contourBounds(contour);
    if (!bounds) continue;
    items.push({
      id: part.id,
      objectId: part.objectId,
      layerId: part.layerId,
      depth: range.back,
      color: part.fassung.color.value,
      ...(textureOf(part.fassung.color.texture) ? { texture: part.fassung.color.texture! } : {}),
      opacity: OPACITY[part.fassung.color.transparency],
      contour,
      bounds,
      locked: part.locked,
    });
  }
  // Same depth: the order of the ids keeps the drawing stable between rebuilds.
  items.sort((a, b) => a.depth - b.depth || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const sceneLayers = layers
    .filter((layer) => visibleLayers.has(layer.id))
    .sort((a, b) => a.position - b.position)
    .map((layer) => ({
      id: layer.id,
      name: layer.name,
      depth: depths.get(layer.id)?.start ?? 0,
      thickness: layer.thickness,
    }));
  return { layers: sceneLayers, items };
}

/** An SVG path for a contour; draw it with `fill-rule="evenodd"` so holes stay open. */
export function contourToPath(contour: Kontur, decimals = 3): string {
  const f = (n: number) => String(Number(n.toFixed(decimals)));
  return contour.rings
    .map((ring) => `M${ring.points.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}Z`)
    .join("");
}
