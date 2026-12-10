import { describe, expect, it } from "vitest";
import { clickSelect, rectSelect, selectableId, type Pickable } from "./selection";

const box = (minX: number, minY: number, maxX: number, maxY: number) => ({ minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY });
const items: Pickable[] = [
  { id: "a", objectId: null, bounds: box(0, 0, 10, 10) },
  { id: "b", objectId: "o1", bounds: box(20, 0, 30, 10) },
  { id: "c", objectId: "o1", bounds: box(40, 0, 50, 10) },
];

describe("clickSelect", () => {
  it("selects the clicked part and clears on empty space", () => {
    expect(clickSelect(["x"], "a", false)).toEqual(["a"]);
    expect(clickSelect(["x"], null, false)).toEqual([]);
  });
  it("adds and removes with shift and keeps the selection on shift plus empty space", () => {
    expect(clickSelect(["a"], "b", true)).toEqual(["a", "b"]);
    expect(clickSelect(["a", "b"], "a", true)).toEqual(["b"]);
    expect(clickSelect(["a"], null, true)).toEqual(["a"]);
  });
});

describe("rectSelect", () => {
  it("takes every part the rectangle touches, whichever corner it was dragged from", () => {
    expect(rectSelect(items, { x1: 15, y1: 5, x2: -5, y2: -5 }, [], false)).toEqual(["a"]);
  });
  it("selects an object once, as a whole", () => {
    expect(rectSelect(items, { x1: 15, y1: -5, x2: 60, y2: 20 }, [], false)).toEqual(["o1"]);
  });
  it("keeps the earlier selection with shift", () => {
    expect(rectSelect(items, { x1: 15, y1: -5, x2: 35, y2: 20 }, ["a"], true)).toEqual(["a", "o1"]);
  });
  it("selects nothing when the rectangle is empty, and replaces without shift", () => {
    expect(rectSelect(items, { x1: 100, y1: 100, x2: 110, y2: 110 }, ["a"], false)).toEqual([]);
  });
  it("maps a part of an object to the object", () => {
    expect(selectableId(items[1]!)).toBe("o1");
    expect(selectableId(items[0]!)).toBe("a");
  });
});
