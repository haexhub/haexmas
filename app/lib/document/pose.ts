import { layerDepths, partDepthRange } from "./depth";
import type { Doc, Part, Pose } from "./types";

/**
 * `pose` is derived when a part is written (data-model.md, parts): position `[x, y, z]` and a
 * rotation about the depth axis as quaternion. z is the back face of the part. Until 3D editing
 * exists nobody reads `pose`, so it is not refreshed when a layer's thickness changes later.
 */
export function derivePose(doc: Doc, part: Pick<Part, "projectId" | "layerId" | "depthOffset" | "ownThickness" | "x" | "y" | "rotation">): Pose {
  const layers = Object.values(doc.layers).filter((layer) => layer.projectId === part.projectId);
  const range = partDepthRange(part, layerDepths(layers));
  const half = (part.rotation * Math.PI) / 360;
  return {
    position: [part.x, part.y, range?.back ?? 0],
    orientation: [0, 0, Math.sin(half), Math.cos(half)],
  };
}
