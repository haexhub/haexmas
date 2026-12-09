import { describe, expect, it } from "vitest";
import type { Kontur } from "~/lib/document/types";
import { contourBounds } from "./contour";
import { anchorPoint, placeContour, placePoint, type Placement } from "./placement";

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
