import { tones, type Tone } from "./colorMix";

/**
 * The bundled textures of a color (spec 002, research R5): five vector patterns described in code.
 * Every drawing place makes its picture from the same description (SC-003): the front view, the
 * thumbnails, the catalog tiles and the color dots. A pattern has a fixed size and direction in
 * millimetres and a fixed strength; nothing about it can be set. It lies in the plane of the
 * design (`userSpaceOnUse`), so it stays calm when a part is moved, turned or scaled (FR-013).
 * The grain is drawn in a darker or lighter tone of the color it sits on (`colorMix.ts`).
 */

export interface TextureStroke {
  /** An SVG path inside the tile, in millimetres. */
  d: string;
  /** Width of the line in millimetres. */
  width: number;
  /** Darker or lighter than the color below. */
  tone: Tone;
  /** How far the tone moves from the color toward black or white, 0 to 1. */
  share: number;
  opacity: number;
}

export interface TextureDef {
  key: string;
  name: { de: string; en: string };
  /** Size of one tile in millimetres, each edge between 20 and 60. */
  tile: { width: number; height: number };
  strokes: readonly TextureStroke[];
}

const dark = (d: string, width: number, share: number, opacity: number): TextureStroke => ({ d, width, tone: "dark", share, opacity });
const light = (d: string, width: number, share: number, opacity: number): TextureStroke => ({ d, width, tone: "light", share, opacity });

/** Lines start and end at the same height (or width), so tiles join without a seam. */
const TEXTURES: readonly TextureDef[] = [
  {
    key: "wood-light",
    name: { de: "Holzmaserung hell", en: "Wood grain, light" },
    tile: { width: 40, height: 30 },
    strokes: [
      dark("M0 4 C10 2 30 6 40 4", 0.3, 0.18, 0.55),
      dark("M0 10 C12 12 28 8 40 10", 0.3, 0.18, 0.55),
      dark("M0 17 C8 15 32 19 40 17", 0.3, 0.18, 0.55),
      dark("M0 24 C14 26 26 22 40 24", 0.3, 0.18, 0.55),
      dark("M0 28.5 C10 27.5 30 29.5 40 28.5", 0.3, 0.18, 0.55),
      light("M4 13.5 C12 12.5 20 14.5 28 13.5", 0.5, 0.3, 0.4),
      light("M12 21 C20 20 26 22 34 21", 0.5, 0.3, 0.4),
    ],
  },
  {
    key: "wood-dark",
    name: { de: "Holzmaserung dunkel", en: "Wood grain, dark" },
    tile: { width: 40, height: 30 },
    strokes: [
      dark("M0 3 C9 1 31 5 40 3", 0.45, 0.4, 0.6),
      dark("M0 9 C13 11 27 7 40 9", 0.45, 0.4, 0.6),
      dark("M0 15 C7 13 33 17 40 15", 0.45, 0.4, 0.6),
      dark("M0 21 C11 23 29 19 40 21", 0.45, 0.4, 0.6),
      dark("M0 27 C10 25 30 29 40 27", 0.45, 0.4, 0.6),
      light("M5 6 C13 5 21 7 29 6", 0.25, 0.25, 0.3),
      light("M10 18 C17 17 25 19 33 18", 0.25, 0.25, 0.3),
      light("M3 24 C10 23 16 25 24 24", 0.25, 0.25, 0.3),
    ],
  },
  {
    key: "veneer",
    name: { de: "Furnier", en: "Veneer" },
    tile: { width: 50, height: 20 },
    strokes: [
      dark("M0 2 C15 1.6 35 2.4 50 2", 0.18, 0.12, 0.5),
      dark("M0 5 C15 5.4 35 4.6 50 5", 0.18, 0.12, 0.5),
      dark("M0 8 C15 7.6 35 8.4 50 8", 0.18, 0.12, 0.5),
      dark("M0 11 C15 11.4 35 10.6 50 11", 0.18, 0.12, 0.5),
      dark("M0 14 C15 13.6 35 14.4 50 14", 0.18, 0.12, 0.5),
      dark("M0 17 C15 17.4 35 16.6 50 17", 0.18, 0.12, 0.5),
      light("M0 3.5 C15 3.2 35 3.8 50 3.5", 0.2, 0.25, 0.35),
      light("M0 9.5 C15 9.8 35 9.2 50 9.5", 0.2, 0.25, 0.35),
      light("M0 15.5 C15 15.2 35 15.8 50 15.5", 0.2, 0.25, 0.35),
    ],
  },
  {
    key: "wood-cross",
    name: { de: "Maserung quer", en: "Cross grain" },
    tile: { width: 30, height: 40 },
    strokes: [
      dark("M4 0 C2 12 6 28 4 40", 0.3, 0.2, 0.55),
      dark("M11 0 C13 10 9 30 11 40", 0.3, 0.2, 0.55),
      dark("M18 0 C16 14 20 26 18 40", 0.3, 0.2, 0.55),
      dark("M25 0 C27 12 23 28 25 40", 0.3, 0.2, 0.55),
      light("M7.5 6 C6.5 14 8.5 22 7.5 30", 0.45, 0.3, 0.4),
      light("M21.5 10 C20.5 18 22.5 26 21.5 34", 0.45, 0.3, 0.4),
    ],
  },
  {
    key: "plywood",
    name: { de: "Sperrholz", en: "Plywood" },
    tile: { width: 60, height: 24 },
    strokes: [
      dark("M0 6 L60 6", 0.25, 0.2, 0.5),
      dark("M0 12 L60 12", 0.25, 0.2, 0.5),
      dark("M0 18 L60 18", 0.25, 0.2, 0.5),
      light("M5 3 C12 2 20 4 27 3", 0.3, 0.25, 0.4),
      light("M33 9 C40 8 48 10 55 9", 0.3, 0.25, 0.4),
      light("M8 15 C15 14 22 16 30 15", 0.3, 0.25, 0.4),
      light("M36 21 C43 20 50 22 57 21", 0.3, 0.25, 0.4),
    ],
  },
];

export const textureKeys: readonly string[] = TEXTURES.map((texture) => texture.key);

/** The valid keys with their names, for texts that tell an agent what it may set. */
export const textureList: readonly { key: string; name: { de: string; en: string } }[] = TEXTURES.map(({ key, name }) => ({ key, name }));

const byKey = new Map(TEXTURES.map((texture) => [texture.key, texture]));

/** The description of a texture; `undefined` for a key this version does not know (FR-015). */
export function textureOf(key: string | null | undefined): TextureDef | undefined {
  return key ? byKey.get(key) : undefined;
}

export interface TextureLine {
  d: string;
  width: number;
  stroke: string;
  opacity: number;
}

/** The lines of a texture on a base color, ready to draw by any renderer. */
export function textureLines(def: TextureDef, baseColor: string): TextureLine[] {
  return def.strokes.map((stroke) => ({
    d: stroke.d,
    width: stroke.width,
    stroke: tones(baseColor, stroke.tone, stroke.share),
    opacity: stroke.opacity,
  }));
}

/** Id of the pattern of a texture on a color; one per pair, so the parts of a drawing share it. */
export const patternId = (key: string, baseColor: string): string => `tex-${key}-${baseColor.replace(/[^0-9a-zA-Z]/g, "")}`;

export interface PatternModel {
  id: string;
  width: number;
  height: number;
  base: string;
  lines: TextureLine[];
}

/** The pattern as data, for a Vue template that draws `<pattern>` itself instead of putting text into the page. */
export function patternModel(key: string, baseColor: string): PatternModel | undefined {
  const def = textureOf(key);
  if (!def) return undefined;
  return { id: patternId(key, baseColor), width: def.tile.width, height: def.tile.height, base: baseColor, lines: textureLines(def, baseColor) };
}

const attr = (text: string): string => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Ids of patterns come from the caller; only plain characters stay. */
const safeId = (id: string): string => id.replace(/[^A-Za-z0-9_-]/g, "_");

function tileBody(def: TextureDef, baseColor: string): string {
  const { width, height } = def.tile;
  const lines = textureLines(def, baseColor)
    .map(
      (line) =>
        `<path d="${line.d}" fill="none" stroke="${attr(line.stroke)}" stroke-width="${line.width}" stroke-opacity="${line.opacity}" stroke-linecap="round"/>`,
    )
    .join("");
  return `<rect width="${width}" height="${height}" fill="${attr(baseColor)}"/>${lines}`;
}

/** An SVG `<pattern>` of the texture on `baseColor`, fixed in the plane of the drawing. `undefined` for an unknown key. */
export function patternSvg(key: string, baseColor: string, id: string): string | undefined {
  const def = textureOf(key);
  if (!def) return undefined;
  return `<pattern id="${safeId(id)}" width="${def.tile.width}" height="${def.tile.height}" patternUnits="userSpaceOnUse">${tileBody(def, baseColor)}</pattern>`;
}

/**
 * One tile as a data address for a CSS `background-image` (the color dots). The tile is `tilePx`
 * wide and keeps its proportions; the dot shows what the pattern looks like, not its real size.
 * `undefined` for an unknown key.
 */
export function textureDataUrl(key: string, baseColor: string, tilePx: number): string | undefined {
  const def = textureOf(key);
  if (!def) return undefined;
  const height = Math.round((tilePx * def.tile.height) / def.tile.width);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${tilePx}" height="${height}" viewBox="0 0 ${def.tile.width} ${def.tile.height}">` +
    `${tileBody(def, baseColor)}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
