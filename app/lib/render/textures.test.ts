import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { patternSvg, textureDataUrl, textureKeys, textureLines, textureOf } from "./textures";

const BASE = "#d9b27c";

describe("textures", () => {
  it("has the five bundled patterns", () => {
    expect([...textureKeys]).toEqual(["wood-light", "wood-dark", "veneer", "wood-cross", "plywood"]);
  });

  it("names every pattern in both languages and sizes its tile between 20 and 60 mm", () => {
    for (const key of textureKeys) {
      const def = textureOf(key)!;
      expect(def.name.de.length).toBeGreaterThan(0);
      expect(def.name.en.length).toBeGreaterThan(0);
      for (const edge of [def.tile.width, def.tile.height]) {
        expect(edge).toBeGreaterThanOrEqual(20);
        expect(edge).toBeLessThanOrEqual(60);
      }
      expect(def.strokes.length).toBeGreaterThan(0);
    }
  });

  it("knows no pattern for an unknown, empty or missing key", () => {
    expect(textureOf("marble")).toBeUndefined();
    expect(textureOf("")).toBeUndefined();
    expect(textureOf(null)).toBeUndefined();
    expect(textureOf(undefined)).toBeUndefined();
    expect(patternSvg("marble", BASE, "p")).toBeUndefined();
    expect(textureDataUrl("marble", BASE, 16)).toBeUndefined();
  });

  it("makes a valid, fixed-size pattern in the plane of the drawing, without script", () => {
    for (const key of textureKeys) {
      const svg = patternSvg(key, BASE, "p1")!;
      const def = textureOf(key)!;
      expect(svg.startsWith('<pattern id="p1"')).toBe(true);
      expect(svg.endsWith("</pattern>")).toBe(true);
      expect(svg).toContain('patternUnits="userSpaceOnUse"');
      expect(svg).toContain(`width="${def.tile.width}" height="${def.tile.height}"`);
      expect(svg).toContain(`<rect width="${def.tile.width}" height="${def.tile.height}" fill="${BASE}"/>`);
      expect(svg.toLowerCase()).not.toContain("<script");
      expect(svg.match(/<path /g)).toHaveLength(def.strokes.length);
    }
  });

  it("draws the grain in tones of the base color, not in the base color", () => {
    const lines = textureLines(textureOf("wood-light")!, BASE);
    expect(lines.every((line) => /^#[0-9a-f]{6}$/.test(line.stroke) && line.stroke !== BASE)).toBe(true);
  });

  it("gives the same result for the same input", () => {
    expect(patternSvg("veneer", BASE, "a")).toBe(patternSvg("veneer", BASE, "a"));
    expect(textureDataUrl("veneer", BASE, 16)).toBe(textureDataUrl("veneer", BASE, 16));
    expect(patternSvg("veneer", BASE, "a")).not.toBe(patternSvg("veneer", "#336699", "a"));
  });

  it("keeps an id and a color from breaking out of the markup", () => {
    const svg = patternSvg("veneer", 'x"><script>', 'a"><script>alert(1)</script>')!;
    expect(svg).not.toContain("<script");
    expect(svg).toContain('id="a___script_alert_1___script_"');
  });

  it("makes a data address for CSS that keeps the proportions of the tile", () => {
    const url = textureDataUrl("veneer", BASE, 20)!;
    expect(url.startsWith("data:image/svg+xml,")).toBe(true);
    const svg = decodeURIComponent(url.slice("data:image/svg+xml,".length));
    expect(svg).toContain('width="20" height="8"');
    expect(svg).toContain('viewBox="0 0 50 20"');
    expect(svg).not.toContain("<pattern");
  });

  it("writes no color in the code, only tones taken from the color it is given", () => {
    for (const file of ["./textures.ts", "./colorMix.ts"]) {
      const source = readFileSync(new URL(file, import.meta.url), "utf8");
      expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(source).not.toMatch(/\b(?:rgba?|hsla?)\(/i);
    }
  });
});
