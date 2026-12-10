/**
 * Structures stored as JSON inside table columns (data-model.md, "Eingebettete Strukturen").
 * Pure types, no runtime code, so the document logic stays free of Vue and the vault.
 */

/** One closed ring in millimetres, at least 3 points, the start point is not repeated. */
export interface Ring {
  points: [number, number][];
}

/** Outer rings and holes under the even-odd fill rule. Origin bottom left, y up. */
export interface Kontur {
  rings: Ring[];
}

export type Transparency = "opaque" | "translucent" | "clear";

export interface FassungMaterial {
  id: string;
  name: string;
  kind: string;
  thickness: number;
  sheet?: { width: number; height: number };
  minWeb?: number;
}

export interface FassungColor {
  id: string;
  name: string;
  value: string;
  transparency: Transparency;
  /** Key of the color's texture when the part was placed or refreshed. Missing: none. */
  texture?: string | null;
}

export interface FassungSize {
  mode: "free" | "fixed";
  min?: { w: number; h: number };
  max?: { w: number; h: number };
  sizes?: [number, number][];
}

/** Immutable copy of contour, material, colour and size, taken when a part is placed or refreshed. */
export interface Fassung {
  contour: Kontur;
  material: FassungMaterial;
  color: FassungColor;
  size: FassungSize;
}

export type OriginKind = "hand" | "import" | "template" | "agent";

/** Where a part came from. Copied on duplicate, move and place, never overwritten. */
export interface Herkunft {
  kind: OriginKind;
  source?: string;
  author?: string;
  license?: string;
  agent?: string;
  brief?: string;
  template?: { instanceId: string; role: string };
}

/** Position `[x, y, z]` and orientation as quaternion `[x, y, z, w]`. */
export interface Pose {
  position: [number, number, number];
  orientation: [number, number, number, number];
}

/** One Immer patch (`{op, path, value}`) on the document image. */
export interface DocPatch {
  op: "add" | "remove" | "replace";
  path: (string | number)[];
  value?: unknown;
}

export interface HistoryPatches {
  patches: DocPatch[];
  inverse: DocPatch[];
}
