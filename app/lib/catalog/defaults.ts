import type { Color, Material } from "~/lib/document/types";

/**
 * Materials and colors the extension offers as a starting point (FR-010). They are proposals: the
 * user can change or delete them like anything else. The ids are fixed, so two devices that seed
 * at the same time end up with the same rows instead of two copies.
 */
export const DEFAULT_COLORS: readonly Color[] = [
  { id: "default-color-natur", name: "Natur", value: "#d9b27c", transparency: "opaque", texture: "wood-light" },
  { id: "default-color-weiss", name: "Weiß", value: "#f5f5f0", transparency: "opaque", texture: null },
  { id: "default-color-schwarz", name: "Schwarz", value: "#1a1a1a", transparency: "opaque", texture: null },
  { id: "default-color-rot", name: "Rot", value: "#b3262e", transparency: "opaque", texture: null },
  { id: "default-color-gruen", name: "Grün", value: "#2e6b3a", transparency: "opaque", texture: null },
  { id: "default-color-blau", name: "Blau", value: "#2a5d9f", transparency: "opaque", texture: null },
  { id: "default-color-gold", name: "Gold", value: "#c9a227", transparency: "opaque", texture: null },
  { id: "default-color-silber", name: "Silber", value: "#b8bcc2", transparency: "opaque", texture: null },
  { id: "default-color-klar", name: "Klar", value: "#cfe8f5", transparency: "clear", texture: null },
  { id: "default-color-opal", name: "Opal", value: "#e8eef2", transparency: "translucent", texture: null },
  { id: "default-color-grau", name: "Pappgrau", value: "#a89f91", transparency: "opaque", texture: null },
  { id: "default-color-filz", name: "Filzgrau", value: "#8d8b87", transparency: "opaque", texture: null },
];

const material = (
  key: string,
  name: string,
  kind: string,
  colorKey: string,
  defaultThickness: number,
): Material => ({
  id: `default-material-${key}`,
  name,
  kind,
  colorId: `default-color-${colorKey}`,
  defaultThickness,
  sheetWidth: null,
  sheetHeight: null,
  minWeb: null,
});

export const DEFAULT_MATERIALS: readonly Material[] = [
  material("sperrholz", "Sperrholz Birke", "Sperrholz", "natur", 4),
  material("vollholz", "Vollholz", "Holz", "natur", 10),
  material("acryl-klar", "Acryl klar", "Acryl", "klar", 3),
  material("acryl-opal", "Acryl opal", "Acryl", "opal", 3),
  material("pappe", "Pappe", "Pappe", "grau", 2),
  material("filz", "Filz", "Filz", "filz", 3),
  material("metall", "Metallblech", "Metall", "silber", 1),
];
