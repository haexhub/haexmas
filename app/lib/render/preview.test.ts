// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { failure } from "~~/tests/helpers/failure";
import { color, fassung, layer, part, project } from "~~/tests/helpers/builders";
import { emptyDoc, type Doc, type Kontur } from "~/lib/document/types";
import { PREVIEW_MAX_BYTES, renderPreview } from "./preview";

const rect = (w: number, h: number): Kontur => ({ rings: [{ points: [[0, 0], [w, 0], [w, h], [0, h]] }] });
const circle = (r: number, n: number): Kontur => ({
  rings: [{ points: Array.from({ length: n }, (_, k): [number, number] => [r + r * Math.cos((2 * Math.PI * k) / n), r + r * Math.sin((2 * Math.PI * k) / n)]) }],
});

const doc = (): Doc => {
  const d = emptyDoc();
  d.projects.p1 = project({ boundsW: 200, boundsH: 100 });
  d.layers.l1 = layer({ id: "l1", name: "Hinten", position: 0 });
  d.layers.l2 = layer({ id: "l2", name: "Vorn & <oben>", position: 1 });
  d.parts.a = part({ id: "a", layerId: "l1", x: 50, y: 0, fassung: fassung({ contour: rect(40, 30) }) });
  d.parts.b = part({
    id: "b",
    layerId: "l2",
    x: 150,
    y: 10,
    fassung: fassung({ contour: rect(20, 20), color: color({ id: "c2", name: "Klar", value: "#cfe8f5", transparency: "clear" }) }),
  });
  return d;
};

const parse = (svg: string) => new DOMParser().parseFromString(svg, "image/svg+xml");

describe("renderPreview", () => {
  it("draws one group per layer, back to front, with colour and opacity of the Fassung", () => {
    const { svg } = renderPreview(doc(), "p1");
    const xml = parse(svg);
    expect(xml.querySelector("parsererror")).toBeNull();
    expect([...xml.querySelectorAll("g[id^=layer-]")].map((g) => g.id)).toEqual(["layer-l1", "layer-l2"]);
    expect(xml.querySelector("#part-a")!.getAttribute("fill")).toBe("#d9b27c");
    expect(xml.querySelector("#part-a")!.hasAttribute("fill-opacity")).toBe(false);
    expect(xml.querySelector("#part-b")!.getAttribute("fill-opacity")).toBe("0.25");
    expect(xml.querySelector("#part-b")!.getAttribute("fill-rule")).toBe("evenodd");
  });

  it("escapes names, and the picture is in mm with the y axis flipped", () => {
    const { svg } = renderPreview(doc(), "p1");
    expect(parse(svg).querySelector("#layer-l2")!.getAttribute("data-name")).toBe("Vorn & <oben>");
    const root = parse(svg).documentElement;
    expect(root.getAttribute("viewBox")).toBe("0 0 200 100");
    expect(root.getAttribute("width")).toBe("200mm");
    expect(root.querySelector("g")!.getAttribute("transform")).toBe("translate(0 100) scale(1 -1)");
  });

  it("reports bounds, the box of each part and no simplification for a small drawing", () => {
    const preview = renderPreview(doc(), "p1");
    expect(preview.bounds).toEqual({ x: 0, y: 0, width: 200, height: 100 });
    expect(preview.items).toEqual([
      { id: "a", bbox: { minX: 30, minY: 0, maxX: 70, maxY: 30 } },
      { id: "b", bbox: { minX: 140, minY: 10, maxX: 160, maxY: 30 } },
    ]);
    expect(preview.simplifiedTo).toBe(0);
  });

  it("shows only the chosen layers", () => {
    const preview = renderPreview(doc(), "p1", { layers: ["l2"] });
    expect(preview.items.map((i) => i.id)).toEqual(["b"]);
    expect(parse(preview.svg).querySelector("#layer-l1")).toBeNull();
  });

  it("shows only the chosen parts, an object id bringing its parts", () => {
    const d = doc();
    d.parts.a!.objectId = "o1";
    d.objects.o1 = { id: "o1", projectId: "p1", catalogItemId: null, name: "O", tags: [], anchorX: 0.5, anchorY: 0, x: 0, y: 0, rotation: 0, scale: 1, mirror: false, visible: true, locked: false, origin: { kind: "hand" } };
    expect(renderPreview(d, "p1", { ids: ["b"] }).items.map((i) => i.id)).toEqual(["b"]);
    expect(renderPreview(d, "p1", { ids: ["o1"] }).items.map((i) => i.id)).toEqual(["a"]);
  });

  it("cuts out a region and leaves out parts outside it", () => {
    const preview = renderPreview(doc(), "p1", { region: { x: 100, y: 0, width: 100, height: 50 } });
    expect(preview.bounds).toEqual({ x: 100, y: 0, width: 100, height: 50 });
    expect(preview.items.map((i) => i.id)).toEqual(["b"]);
    expect(parse(preview.svg).documentElement.getAttribute("viewBox")).toBe("100 0 100 50");
  });

  it("falls back to the extent of the parts without a build space, and to a small box without parts", () => {
    const d = doc();
    d.projects.p1 = project();
    expect(renderPreview(d, "p1").bounds).toEqual({ x: 30, y: 0, width: 130, height: 30 });
    d.parts = {};
    expect(renderPreview(d, "p1").bounds).toEqual({ x: 0, y: 0, width: 100, height: 100 });
  });

  it("leaves out hidden parts and hidden layers", () => {
    const d = doc();
    d.parts.a!.visible = false;
    d.layers.l2!.visible = false;
    const preview = renderPreview(d, "p1");
    expect(preview.items).toEqual([]);
  });

  it("names the layer or part it does not know, and a region without size", () => {
    expect(failure(() => renderPreview(doc(), "p1", { layers: ["l1", "x"] })).path).toBe("layers[1]");
    expect(failure(() => renderPreview(doc(), "p1", { layers: ["x"] })).validValues).toEqual(["l1", "l2"]);
    expect(failure(() => renderPreview(doc(), "p1", { ids: ["zz"] })).path).toBe("ids[0]");
    expect(failure(() => renderPreview(doc(), "p1", { region: { x: 0, y: 0, width: 0, height: 5 } })).path).toBe("region");
    expect(failure(() => renderPreview(doc(), "nope")).code).toBe("not_found");
  });
});

describe("renderPreview size", () => {
  const heavy = (parts: number, points: number): Doc => {
    const d = doc();
    d.parts = {};
    for (let i = 0; i < parts; i++) {
      d.parts[`h${i}`] = part({ id: `h${i}`, layerId: "l1", x: 10 * i, y: 0, fassung: fassung({ contour: circle(20, points) }) });
    }
    return d;
  };

  it("simplifies a heavy drawing until it is under 48 KiB and says how far it moved the outline", () => {
    const preview = renderPreview(heavy(20, 3000), "p1");
    expect(new TextEncoder().encode(preview.svg).length).toBeLessThanOrEqual(PREVIEW_MAX_BYTES);
    expect(preview.simplifiedTo).toBeGreaterThan(0);
    expect(preview.simplifiedTo).toBeLessThanOrEqual(10);
    expect(parse(preview.svg).querySelector("parsererror")).toBeNull();
  });

  it("uses the smallest tolerance that fits", () => {
    const small = renderPreview(heavy(2, 400), "p1");
    expect(small.simplifiedTo).toBeLessThan(0.1);
    const exact = renderPreview(heavy(1, 50), "p1");
    expect(exact.simplifiedTo).toBe(0);
  });

  it("keeps every part, closed rings and the proportions when simplified", () => {
    const preview = renderPreview(heavy(20, 3000), "p1");
    const xml = parse(preview.svg);
    expect(xml.querySelectorAll("path")).toHaveLength(20);
    expect([...xml.querySelectorAll("path")].every((p) => p.getAttribute("d")!.endsWith("Z"))).toBe(true);
    expect(preview.items[0]!.bbox).toEqual({ minX: -20, minY: 0, maxX: 20, maxY: 40 });
  });

  it("fails with too_large and a hint when even the coarsest drawing does not fit", () => {
    const d = heavy(4000, 8);
    const error = failure(() => renderPreview(d, "p1", { maxBytes: 4 * 1024 }));
    expect(error.code).toBe("too_large");
    expect(error.message).toContain("region");
  });
});
