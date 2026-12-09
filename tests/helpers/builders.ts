import type { Fassung, Herkunft, Layer, Part, PartObject, Project } from "~/lib/document/types";

/** Row builders for tests: sensible defaults, any field can be overridden. */

export const origin = (over: Partial<Herkunft> = {}): Herkunft => ({ kind: "hand", ...over });

export const fassung = (over: Partial<Fassung> = {}): Fassung => ({
  contour: { rings: [{ points: [[0, 0], [10, 0], [10, 10], [0, 10]] }] },
  material: { id: "m1", name: "Birke", kind: "Sperrholz", thickness: 4 },
  color: { id: "c1", name: "Natur", value: "#d9b27c", transparency: "opaque" },
  size: { mode: "free" },
  ...over,
});

export const project = (over: Partial<Project> = {}): Project => ({
  id: "p1",
  name: "Entwurf",
  boundsW: null,
  boundsH: null,
  minWeb: 1.5,
  stepSmall: 0.5,
  stepLarge: 5,
  grid: 5,
  ...over,
});

export const layer = (over: Partial<Layer> = {}): Layer => ({
  id: "l1",
  projectId: "p1",
  name: "Hinten",
  position: 0,
  thickness: 4,
  gap: 0,
  visible: true,
  ...over,
});

export const part = (over: Partial<Part> = {}): Part => ({
  id: "a",
  projectId: "p1",
  objectId: null,
  layerId: "l1",
  catalogItemId: "i1",
  variantId: "v1",
  catalogRevision: 1,
  fassung: fassung(),
  name: "Teil",
  tags: [],
  ownThickness: null,
  depthOffset: 0,
  anchorX: 0.5,
  anchorY: 0,
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  mirror: false,
  pose: { position: [0, 0, 0], orientation: [0, 0, 0, 1] },
  visible: true,
  locked: false,
  templateInstanceId: null,
  templateRole: null,
  origin: origin(),
  ...over,
});

export const object = (over: Partial<PartObject> = {}): PartObject => ({
  id: "o1",
  projectId: "p1",
  catalogItemId: null,
  name: "Objekt",
  tags: [],
  anchorX: 0.5,
  anchorY: 0,
  x: 0,
  y: 0,
  rotation: 0,
  scale: 1,
  mirror: false,
  visible: true,
  locked: false,
  origin: origin(),
  ...over,
});
