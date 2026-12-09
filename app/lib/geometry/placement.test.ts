import { describe, expect, it } from "vitest";
import type { Kontur } from "~/lib/document/types";
import { contourBounds } from "./contour";
import { anchorPoint, boxBeside, boxInside, placeContour, placedBounds, placePoint, positionForBox, unionBounds, type Placement } from "./placement";

const rect: Kontur = { rings: [{ points: [[0, 0], [20, 0], [20, 10], [0, 10]] }] };

const base: Placement = { x: 0, y: 0, anchorX: 0.5, anchorY: 0, rotation: 0, scaleX: 1, scaleY: 1, mirror: false };

describe("placement", () => {
  it("puts the anchor (middle of the bottom edge) on the position", () => {
    const placed = placeContour(rect, { ...base, x: 100, y: 50 });
    const bounds = contourBounds(placed)!;
    expect(bounds.minX).toBeCloseTo(90);
    expect(bounds.maxX).toBeCloseTo(110);
    expect(bounds.minY).toBeCloseTo(50);
    expect(bounds.maxY).toBeCloseTo(60);
  });

  it("scales around the anchor and keeps the anchor point where it is", () => {
    const placement = { ...base, x: 100, y: 50, scaleX: 2, scaleY: 3 };
    const bounds = contourBounds(placeContour(rect, placement))!;
    expect(bounds.maxX - bounds.minX).toBeCloseTo(40);
    expect(bounds.maxY - bounds.minY).toBeCloseTo(30);
    const anchor = anchorPoint({ minX: 0, minY: 0, maxX: 20, maxY: 10, width: 20, height: 10 }, placement);
    const [ax, ay] = placePoint(anchor, anchor, placement);
    expect(ax).toBeCloseTo(100);
    expect(ay).toBeCloseTo(50);
  });

  it("rotates counter-clockwise around the anchor", () => {
    const placed = placeContour(rect, { ...base, rotation: 90 });
    const bounds = contourBounds(placed)!;
    // The 20 x 10 rectangle standing on its anchor now lies on its side, to the left of it.
    expect(bounds.minX).toBeCloseTo(-10);
    expect(bounds.maxX).toBeCloseTo(0);
    expect(bounds.minY).toBeCloseTo(-10);
    expect(bounds.maxY).toBeCloseTo(10);
  });

  it("mirrors along the vertical axis through the anchor", () => {
    const flag: Kontur = { rings: [{ points: [[0, 0], [10, 0], [0, 10]] }] };
    const bounds = contourBounds(placeContour(flag, { ...base, anchorX: 0, mirror: true }))!;
    expect(bounds.minX).toBeCloseTo(-10);
    expect(bounds.maxX).toBeCloseTo(0);
  });

  it("returns no rings for an empty contour", () => {
    expect(placeContour({ rings: [] }, base).rings).toEqual([]);
  });
});

describe("positionForBox and the box helpers", () => {
  const box = (minX: number, minY: number, maxX: number, maxY: number) => ({ minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY });
  // A part of 20 x 10 with its anchor in the middle of the bottom edge: its box at (0, 0) is x -10..10, y 0..10.
  const at0 = box(-10, 0, 10, 10);
  const house = box(0, 0, 40, 30);

  it("shifts the part so that its box side meets the target", () => {
    expect(positionForBox(at0, { left: 50, bottom: 5 })).toEqual({ x: 60, y: 5 });
    expect(positionForBox(at0, { right: 100, top: 100 })).toEqual({ x: 90, y: 90 });
    expect(positionForBox(at0, { centerX: 100, centerY: 100 })).toEqual({ x: 100, y: 95 });
    expect(positionForBox(at0, {}, { x: 7, y: 8 })).toEqual({ x: 7, y: 8 });
  });

  it("puts a part to the right of the house with 10 mm gap on the same base line", () => {
    const { x, y } = positionForBox(at0, boxBeside(house, "right", 10));
    const placed = box(x - 10, y, x + 10, y + 10);
    expect(placed.minX - house.maxX).toBe(10);
    expect(placed.minY).toBe(house.minY);
  });

  it("supports left, top and bottom and the alignments", () => {
    expect(boxBeside(house, "left", 5)).toEqual({ right: -5, bottom: 0 });
    expect(boxBeside(house, "right", 5, "top")).toEqual({ left: 45, top: 30 });
    expect(boxBeside(house, "right", 5, "center")).toEqual({ left: 45, centerY: 15 });
    expect(boxBeside(house, "top", 2)).toEqual({ bottom: 32, centerX: 20 });
    expect(boxBeside(house, "top", 2, "left")).toEqual({ bottom: 32, left: 0 });
    expect(boxBeside(house, "bottom", 2, "right")).toEqual({ top: -2, right: 40 });
  });

  it("places inside the build space relative to its sides", () => {
    const space = box(0, 0, 600, 400);
    expect(boxInside(space, "center", 0)).toEqual({ centerX: 300, centerY: 200 });
    expect(boxInside(space, "left", 20)).toEqual({ left: 20, centerY: 200 });
    expect(boxInside(space, "right", 20)).toEqual({ right: 580, centerY: 200 });
    expect(boxInside(space, "bottom", 10)).toEqual({ bottom: 10, centerX: 300 });
    expect(boxInside(space, "top", 10)).toEqual({ top: 390, centerX: 300 });
  });
});

describe("placedBounds and unionBounds", () => {
  it("measures the placed contour and merges boxes", () => {
    const bounds = placedBounds(rect, { ...base, x: 50, y: 20, rotation: 90 })!;
    expect(bounds.minX).toBeCloseTo(40);
    expect(bounds.maxX).toBeCloseTo(50);
    expect(bounds.maxY).toBeCloseTo(30);
    const union = unionBounds([bounds, { minX: 0, minY: 0, maxX: 5, maxY: 5, width: 5, height: 5 }])!;
    expect(union).toMatchObject({ minX: 0, minY: 0, maxX: 50 });
    expect(unionBounds([])).toBeNull();
  });
});
