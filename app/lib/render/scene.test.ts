import { describe, expect, it } from "vitest";
import { emptyDoc, type Doc } from "~/lib/document/types";
import { fassung, layer, object, part } from "~~/tests/helpers/builders";
import { buildScene, contourToPath, OPACITY } from "./scene";

function docWith(parts: ReturnType<typeof part>[], extra: { layers?: ReturnType<typeof layer>[] } = {}): Doc {
  const doc = emptyDoc();
  const layers = extra.layers ?? [layer({ id: "l1", position: 0 }), layer({ id: "front", position: 1, gap: 2 })];
  for (const l of layers) doc.layers[l.id] = l;
  for (const p of parts) doc.parts[p.id] = p;
  return doc;
}

describe("buildScene", () => {
  it("orders visible parts back to front by depth, not by insertion", () => {
    const doc = docWith([
      part({ id: "front-part", layerId: "front" }),
      part({ id: "back-part", layerId: "l1" }),
    ]);
    expect(buildScene(doc, "p1").items.map((i) => i.id)).toEqual(["back-part", "front-part"]);
  });

  it("uses the depth offset within the same layer", () => {
    const doc = docWith([
      part({ id: "a", layerId: "l1", depthOffset: 1 }),
      part({ id: "b", layerId: "l1", depthOffset: 0 }),
    ]);
    expect(buildScene(doc, "p1").items.map((i) => i.id)).toEqual(["b", "a"]);
  });

  it("hides hidden parts, hidden layers and parts of hidden objects", () => {
    const doc = docWith(
      [
        part({ id: "shown" }),
        part({ id: "hidden", visible: false }),
        part({ id: "on-hidden-layer", layerId: "gone" }),
        part({ id: "in-hidden-object", objectId: "o1" }),
        part({ id: "in-shown-object", objectId: "o2" }),
        part({ id: "no-layer", layerId: null }),
      ],
      { layers: [layer({ id: "l1" }), layer({ id: "gone", position: 1, visible: false })] },
    );
    doc.objects.o1 = object({ id: "o1", visible: false });
    doc.objects.o2 = object({ id: "o2" });
    expect(buildScene(doc, "p1").items.map((i) => i.id).sort()).toEqual(["in-shown-object", "shown"]);
  });

  it("ignores parts and layers of other projects", () => {
    const doc = docWith([part({ id: "mine" }), part({ id: "other", projectId: "p2" })]);
    doc.layers.l9 = layer({ id: "l9", projectId: "p2" });
    const scene = buildScene(doc, "p1");
    expect(scene.items.map((i) => i.id)).toEqual(["mine"]);
    expect(scene.layers.map((l) => l.id)).toEqual(["l1", "front"]);
  });

  it("takes colour and opacity from the fassung and places the contour", () => {
    const base = fassung();
    const glass = fassung({ color: { ...base.color, transparency: "clear" } });
    const doc = docWith([part({ id: "g", fassung: glass, x: 100, y: 50 })]);
    const [item] = buildScene(doc, "p1").items;
    expect(item?.color).toBe(base.color.value);
    expect(item?.opacity).toBe(OPACITY.clear);
    // The 10 x 10 default contour stands centred on x = 100 with its bottom edge at y = 50.
    expect(item?.bounds).toEqual({ minX: 95, maxX: 105, minY: 50, maxY: 60, width: 10, height: 10 });
  });

  it("takes the texture of the color when this version knows it, and none for a plain or unknown key", () => {
    const base = fassung();
    const withTexture = (texture?: string | null) => fassung({ color: { ...base.color, ...(texture === undefined ? {} : { texture }) } });
    const doc = docWith([
      part({ id: "wood", fassung: withTexture("veneer") }),
      part({ id: "plain", fassung: withTexture() }),
      part({ id: "none", fassung: withTexture(null) }),
      part({ id: "future", fassung: withTexture("marble") }),
    ]);
    const byId = Object.fromEntries(buildScene(doc, "p1").items.map((i) => [i.id, i]));
    expect(byId.wood?.texture).toBe("veneer");
    expect(byId.plain).not.toHaveProperty("texture");
    expect(byId.none).not.toHaveProperty("texture");
    expect(byId.future).not.toHaveProperty("texture");
    expect(byId.future?.color).toBe(base.color.value);
  });

  it("reports layer depths back to front with their gaps", () => {
    const doc = docWith([]);
    const { layers } = buildScene(doc, "p1");
    expect(layers.map((l) => [l.id, l.depth])).toEqual([["l1", 0], ["front", 6]]);
  });

  it("keeps the locked flag for display", () => {
    const doc = docWith([part({ id: "a", locked: true })]);
    expect(buildScene(doc, "p1").items[0]?.locked).toBe(true);
  });
});

describe("contourToPath", () => {
  it("writes every ring as a closed sub-path", () => {
    const path = contourToPath({
      rings: [
        { points: [[0, 0], [10, 0], [10, 10]] },
        { points: [[2, 2], [4, 2], [4, 4]] },
      ],
    });
    expect(path).toBe("M0 0L10 0L10 10ZM2 2L4 2L4 4Z");
  });

  it("rounds to the given decimals", () => {
    expect(contourToPath({ rings: [{ points: [[0.12345, 0], [1, 0], [1, 1]] }] }, 2)).toBe("M0.12 0L1 0L1 1Z");
  });
});
