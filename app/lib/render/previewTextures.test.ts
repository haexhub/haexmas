// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { color, fassung, layer, part, project } from "~~/tests/helpers/builders";
import { emptyDoc, type Doc, type Kontur } from "~/lib/document/types";
import { renderPreview } from "./preview";
import { patternSvg } from "./textures";

const rect = (w: number, h: number): Kontur => ({ rings: [{ points: [[0, 0], [w, 0], [w, h], [0, h]] }] });
const circle = (r: number, n: number): Kontur => ({
  rings: [{ points: Array.from({ length: n }, (_, k): [number, number] => [r + r * Math.cos((2 * Math.PI * k) / n), r + r * Math.sin((2 * Math.PI * k) / n)]) }],
});
const parse = (svg: string) => new DOMParser().parseFromString(svg, "image/svg+xml");
const bytes = (svg: string) => new TextEncoder().encode(svg).length;

const wood = (texture: string | null, over: Partial<ReturnType<typeof color>> = {}) => color({ texture, ...over });

/** a and b are veneer on the same color, c is plywood, d has no texture. */
const doc = (): Doc => {
  const d = emptyDoc();
  d.projects.p1 = project({ boundsW: 200, boundsH: 100 });
  d.layers.l1 = layer({ id: "l1", name: "Hinten", position: 0 });
  const add = (id: string, x: number, c: ReturnType<typeof color>, size = 20) => {
    d.parts[id] = part({ id, layerId: "l1", x, y: 0, fassung: fassung({ contour: rect(size, size), color: c }) });
  };
  add("a", 20, wood("veneer"));
  add("b", 60, wood("veneer"));
  add("c", 100, wood("plywood"));
  add("d", 140, wood(null, { value: "#336699" }));
  return d;
};

describe("renderPreview with textures", () => {
  it("fills textured parts with a pattern in <defs>, one per pair of texture and color, and says it kept them", () => {
    const preview = renderPreview(doc(), "p1");
    const xml = parse(preview.svg);
    expect(xml.querySelector("parsererror")).toBeNull();
    expect(preview.textures).toBe("kept");
    expect(xml.querySelectorAll("defs > pattern")).toHaveLength(2);
    const fillA = xml.querySelector("#part-a")!.getAttribute("fill")!;
    expect(fillA).toMatch(/^url\(#[\w-]+\)$/);
    expect(xml.querySelector("#part-b")!.getAttribute("fill")).toBe(fillA);
    expect(xml.querySelector("#part-c")!.getAttribute("fill")).not.toBe(fillA);
    expect(xml.getElementById(fillA.slice(5, -1))).not.toBeNull();
  });

  it("leaves a part without a texture as it was, and a project without textures has no `textures` and no <defs>", () => {
    const preview = renderPreview(doc(), "p1");
    const xml = parse(preview.svg);
    expect(xml.querySelector("#part-d")!.getAttribute("fill")).toBe("#336699");
    const plain = doc();
    for (const p of Object.values(plain.parts)) p.fassung.color.texture = null;
    const without = renderPreview(plain, "p1");
    expect(without).not.toHaveProperty("textures");
    expect(without.svg).not.toContain("<defs>");
  });

  it("draws an unknown texture as a plain color", () => {
    const d = doc();
    d.parts.a!.fassung.color.texture = "marble";
    d.parts.b!.fassung.color.texture = null;
    d.parts.c!.fassung.color.texture = null;
    const preview = renderPreview(d, "p1");
    expect(preview).not.toHaveProperty("textures");
    expect(parse(preview.svg).querySelector("#part-a")!.getAttribute("fill")).toBe("#d9b27c");
  });

  it("keeps the opacity of a clear color on a textured part (FR-013)", () => {
    const d = doc();
    d.parts.a!.fassung.color.transparency = "clear";
    const xml = parse(renderPreview(d, "p1").svg);
    expect(xml.querySelector("#part-a")!.getAttribute("fill")).toMatch(/^url\(#/);
    expect(xml.querySelector("#part-a")!.getAttribute("fill-opacity")).toBe("0.25");
  });

  it("uses the description of textures.ts and a tile of the same size on a small and a large part", () => {
    const d = doc();
    d.parts.big = part({ id: "big", layerId: "l1", x: 100, y: 0, fassung: fassung({ contour: rect(90, 90), color: wood("veneer") }) });
    const xml = parse(renderPreview(d, "p1").svg);
    const id = xml.querySelector("#part-a")!.getAttribute("fill")!.slice(5, -1);
    expect(xml.querySelector("#part-big")!.getAttribute("fill")).toBe(`url(#${id})`);
    const pattern = xml.getElementById(id)!;
    expect(pattern.getAttribute("patternUnits")).toBe("userSpaceOnUse");
    expect(pattern.getAttribute("width")).toBe("50");
    const expected = parse(`<svg xmlns="http://www.w3.org/2000/svg">${patternSvg("veneer", "#d9b27c", id)}</svg>`).querySelector("pattern")!;
    expect(pattern.innerHTML).toBe(expected.innerHTML);
  });

  it("drops the patterns, and says so, when the drawing is too large with them (FR-020)", () => {
    // Rectangles have no point to simplify, so only dropping the patterns can make the drawing smaller.
    const build = (texture: string | null): Doc => {
      const d = emptyDoc();
      d.projects.p1 = project({ boundsW: 4000, boundsH: 100 });
      d.layers.l1 = layer({ id: "l1", position: 0 });
      for (let i = 0; i < 300; i++) {
        d.parts[`h${i}`] = part({ id: `h${i}`, layerId: "l1", x: 10 * i, y: 0, fassung: fassung({ contour: rect(8, 8), color: wood(texture) }) });
      }
      return d;
    };
    const plain = renderPreview(build(null), "p1");
    const limit = bytes(plain.svg);
    const textured = build("wood-dark");
    expect(bytes(renderPreview(textured, "p1", { maxBytes: 10 * limit }).svg)).toBeGreaterThan(limit);

    const cut = renderPreview(textured, "p1", { maxBytes: limit });
    expect(cut.textures).toBe("dropped");
    expect(bytes(cut.svg)).toBeLessThanOrEqual(limit);
    expect(cut.svg).not.toContain("<pattern");
    expect(parse(cut.svg).querySelector("#part-h0")!.getAttribute("fill")).toBe("#d9b27c");
    expect(renderPreview(textured, "p1", { maxBytes: 10 * limit }).textures).toBe("kept");
  });

  it("still refuses with too_large when even the plain drawing does not fit", () => {
    const d = doc();
    expect(() => renderPreview(d, "p1", { maxBytes: 50 })).toThrow(/does not fit/);
  });

  it("fits 200 textured parts in a few colors into 48 KiB (SC-006)", () => {
    const d = emptyDoc();
    d.projects.p1 = project({ boundsW: 4000, boundsH: 100 });
    d.layers.l1 = layer({ id: "l1", position: 0 });
    const keys = ["wood-light", "wood-dark", "veneer", "wood-cross", "plywood"];
    for (let i = 0; i < 200; i++) {
      d.parts[`h${i}`] = part({ id: `h${i}`, layerId: "l1", x: 10 * i, y: 0, fassung: fassung({ contour: circle(8, 12), color: wood(keys[i % keys.length]!) }) });
    }
    const preview = renderPreview(d, "p1");
    expect(bytes(preview.svg)).toBeLessThanOrEqual(48 * 1024);
    expect(preview.textures).toBe("kept");
  });
});
