import { describe, expect, it } from "vitest";
import { layerDepths, totalDepth, type DepthLayer, type DepthPart } from "./depth";

const layer = (id: string, position: number, thickness: number, gap = 0): DepthLayer => ({
  id,
  position,
  thickness,
  gap,
});

const onePartEach = (...ids: string[]): DepthPart[] => ids.map((layerId) => ({ layerId }));

describe("layerDepths", () => {
  it("stacks 6, 4 and 3 mm layers without a gap at 0, 6 and 10", () => {
    const depths = layerDepths([layer("a", 0, 6), layer("b", 1, 4), layer("c", 2, 3)]);
    expect([...depths.values()].map((d) => d.start)).toEqual([0, 6, 10]);
  });

  it("adds a gap of 5 mm in front of the second layer", () => {
    const depths = layerDepths([layer("a", 0, 6), layer("b", 1, 4, 5), layer("c", 2, 3)]);
    expect([...depths.values()].map((d) => d.start)).toEqual([0, 11, 15]);
  });

  it("orders by position, not by the order of the list", () => {
    const depths = layerDepths([layer("c", 2, 3), layer("a", 0, 6), layer("b", 1, 4)]);
    expect(depths.get("a")?.start).toBe(0);
    expect(depths.get("b")?.start).toBe(6);
    expect(depths.get("c")?.start).toBe(10);
  });

  it("ignores a gap on the rearmost layer", () => {
    expect(layerDepths([layer("a", 0, 6, 9)]).get("a")?.start).toBe(0);
  });
});

describe("totalDepth", () => {
  const layers = [layer("a", 0, 6), layer("b", 1, 4), layer("c", 2, 3)];

  it("is 13 mm for one part on each of the layers 6, 4 and 3", () => {
    expect(totalDepth(layers, onePartEach("a", "b", "c"))).toBe(13);
  });

  it("is 18 mm when 5 mm gap lies in front of the second layer", () => {
    const gapped = [layer("a", 0, 6), layer("b", 1, 4, 5), layer("c", 2, 3)];
    expect(totalDepth(gapped, onePartEach("a", "b", "c"))).toBe(18);
  });

  it("counts only layers that hold a part", () => {
    expect(totalDepth(layers, onePartEach("a", "b"))).toBe(10);
  });

  it("grows with a depth offset in front and with an own thickness", () => {
    expect(totalDepth(layers, [{ layerId: "a" }, { layerId: "c", depthOffset: 2 }])).toBe(15);
    expect(totalDepth(layers, [{ layerId: "a", ownThickness: 10 }])).toBe(10);
  });

  it("allows a negative offset to reach behind the first layer", () => {
    expect(totalDepth(layers, [{ layerId: "a", depthOffset: -2 }, { layerId: "c" }])).toBe(15);
  });

  it("is 0 without parts and skips parts with an unknown layer", () => {
    expect(totalDepth(layers, [])).toBe(0);
    expect(totalDepth(layers, [{ layerId: "x" }, { layerId: null }])).toBe(0);
  });

  it("does not grow when a second part shares a layer (FR-046)", () => {
    expect(totalDepth(layers, onePartEach("a", "b", "c", "b", "b"))).toBe(13);
  });
});
