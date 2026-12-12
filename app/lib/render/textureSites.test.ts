// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { color, fassung, layer, part, project } from "~~/tests/helpers/builders";
import { makePreview } from "~/lib/catalog/preview";
import { emptyDoc, type Doc } from "~/lib/document/types";
import { renderPreview } from "./preview";
import { renderThumbnail } from "./thumbnail";
import { swatchStyle } from "./swatchStyle";
import { tilePicture } from "./tilePicture";
import { patternModel, patternSvg, textureKeys, textureOf } from "./textures";
import de from "../../i18n/locales/de.json";
import en from "../../i18n/locales/en.json";

/** SC-003: every place that draws a texture takes it from the one description in textures.ts. */
const BASE = "#d9b27c";
const rect = { rings: [{ points: [[0, 0], [40, 0], [40, 20], [0, 20]] as [number, number][] }] };

const projectWith = (key: string, transparency: "opaque" | "clear" = "opaque"): Doc => {
  const d = emptyDoc();
  d.projects.p1 = project({ boundsW: 200, boundsH: 100 });
  d.layers.l1 = layer({ id: "l1", position: 0 });
  d.parts.a = part({ id: "a", layerId: "l1", x: 50, y: 0, fassung: fassung({ contour: rect, color: color({ value: BASE, transparency, texture: key }) }) });
  return d;
};

const decode = (url: string) => decodeURIComponent(url.slice("data:image/svg+xml,".length));
const parse = (svg: string) => new DOMParser().parseFromString(svg, "image/svg+xml");
/** Tile size and the lines of a pattern, however it is written, so the places can be compared. */
const shape = (pattern: Element) => ({
  width: pattern.getAttribute("width"),
  height: pattern.getAttribute("height"),
  units: pattern.getAttribute("patternUnits"),
  base: pattern.querySelector("rect")!.getAttribute("fill"),
  lines: [...pattern.querySelectorAll("path")].map((p) => [p.getAttribute("d"), p.getAttribute("stroke"), p.getAttribute("stroke-width"), p.getAttribute("stroke-opacity")]),
});

describe.each(textureKeys)("the texture %s at every drawing place", (key) => {
  const reference = shape(parse(`<svg xmlns="http://www.w3.org/2000/svg">${patternSvg(key, BASE, "ref")}</svg>`).querySelector("pattern")!);

  it("is the same in the preview for agents, the project thumbnail and the catalog tile", () => {
    const d = projectWith(key);
    const preview = shape(parse(renderPreview(d, "p1").svg).querySelector("pattern")!);
    const thumbnail = shape(parse(renderThumbnail(d, "p1")).querySelector("pattern")!);
    const tile = shape(parse(decode(tilePicture(makePreview(rect), BASE, key))).querySelector("pattern")!);
    expect(preview).toEqual(reference);
    expect(thumbnail).toEqual(reference);
    expect(tile).toEqual(reference);
  });

  it("is the same in the model the canvas draws and in the swatches", () => {
    const model = patternModel(key, BASE)!;
    expect(model.lines.map((l) => [l.d, l.stroke, String(l.width), String(l.opacity)])).toEqual(reference.lines);
    expect([String(model.width), String(model.height)]).toEqual([reference.width, reference.height]);
    expect(decodeURIComponent(swatchStyle(BASE, key).backgroundImage!)).toContain(`viewBox="0 0 ${model.width} ${model.height}"`);
    expect(model.lines.length).toBe(textureOf(key)!.strokes.length);
  });

  it("keeps the opacity of a clear color on the part that has it (FR-013)", () => {
    const xml = parse(renderPreview(projectWith(key, "clear"), "p1").svg);
    expect(xml.querySelector("#part-a")!.getAttribute("fill-opacity")).toBe("0.25");
    expect(xml.querySelector("#part-a")!.getAttribute("fill")).toMatch(/^url\(#/);
  });
});

describe("the names of the textures", () => {
  it("are the same in the code and in both languages, so no place shows another name", () => {
    for (const key of textureKeys) {
      const def = textureOf(key)!;
      expect((de.textures as Record<string, string>)[key]).toBe(def.name.de);
      expect((en.textures as Record<string, string>)[key]).toBe(def.name.en);
    }
    expect(Object.keys(de.textures).sort()).toEqual([...textureKeys, "none", "unknown"].sort());
    expect(Object.keys(en.textures).sort()).toEqual(Object.keys(de.textures).sort());
  });
});
