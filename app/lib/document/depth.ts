import { partThickness } from "./thickness";

/**
 * Depth is never stored: it is a pure function of thicknesses and gaps (FR-012, research R8).
 * Depth runs from the back (0) to the front; layers are ordered back to front by `position`.
 */

export interface DepthLayer {
  id: string;
  position: number;
  thickness: number;
  /** Gap to the layer behind. */
  gap: number;
}

export interface DepthPart {
  layerId: string | null;
  ownThickness?: number | null;
  depthOffset?: number;
}

export interface LayerDepth {
  /** Depth of the back face of the layer. */
  start: number;
  thickness: number;
}

/** Back-face depth of every layer: start of the layer behind + its thickness + own gap. */
export function layerDepths(layers: readonly DepthLayer[]): Map<string, LayerDepth> {
  const result = new Map<string, LayerDepth>();
  const ordered = [...layers].sort((a, b) => a.position - b.position);
  let cursor = 0;
  ordered.forEach((layer, index) => {
    const start = index === 0 ? 0 : cursor + layer.gap;
    result.set(layer.id, { start, thickness: layer.thickness });
    cursor = start + layer.thickness;
  });
  return result;
}

/** The depth range one part occupies, or null when its layer is unknown. */
export function partDepthRange(
  part: DepthPart,
  depths: ReadonlyMap<string, LayerDepth>,
): { back: number; front: number } | null {
  if (part.layerId === null) return null;
  const layer = depths.get(part.layerId);
  if (!layer) return null;
  const back = layer.start + (part.depthOffset ?? 0);
  return { back, front: back + (partThickness(part, layer) ?? 0) };
}

/** Total depth from the rearmost to the foremost face of all parts, offsets included. */
export function totalDepth(layers: readonly DepthLayer[], parts: readonly DepthPart[]): number {
  const depths = layerDepths(layers);
  let back = Infinity;
  let front = -Infinity;
  for (const part of parts) {
    const range = partDepthRange(part, depths);
    if (!range) continue;
    back = Math.min(back, range.back);
    front = Math.max(front, range.front);
  }
  return front === -Infinity ? 0 : front - back;
}
