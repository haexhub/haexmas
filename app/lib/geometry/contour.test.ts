import { describe, expect, it } from "vitest";
import type { Kontur } from "~/lib/document/types";
import { closeRing, contourArea, contourBounds, nestRings, normalizeRing, pointInRing, ringArea, toOrigin, validateContour, type Point } from "./contour";

const square = (x: number, y: number, size: number): { points: Point[] } => ({
  points: [[x, y], [x + size, y], [x + size, y + size], [x, y + size]],
});

describe("ringArea and bounds", () => {
  it("is positive counter-clockwise and negative clockwise", () => {
    expect(ringArea(square(0, 0, 10).points)).toBe(100);
    expect(ringArea([...square(0, 0, 10).points].reverse())).toBe(-100);
  });

  it("gives the bounding box of all rings", () => {
    const bounds = contourBounds({ rings: [square(0, 0, 10), square(20, 5, 5)] });
    expect(bounds).toMatchObject({ minX: 0, minY: 0, maxX: 25, maxY: 10, width: 25, height: 10 });
    expect(contourBounds({ rings: [] })).toBeNull();
  });
});

describe("pointInRing", () => {
  it("tells inside from outside", () => {
    const ring = square(0, 0, 10).points;
    expect(pointInRing([5, 5], ring)).toBe(true);
    expect(pointInRing([15, 5], ring)).toBe(false);
  });
});

describe("normalizeRing and closeRing", () => {
  it("drops repeated points and a repeated closing point", () => {
    expect(normalizeRing([[0, 0], [0, 0], [4, 0], [4, 4], [0, 0]])).toEqual([[0, 0], [4, 0], [4, 4]]);
  });

  it("reports whether a path was closed explicitly or had to be closed", () => {
    expect(closeRing([[0, 0], [4, 0], [4, 4]]).wasOpen).toBe(true);
    expect(closeRing([[0, 0], [4, 0], [4, 4], [0, 0]]).wasOpen).toBe(false);
  });
});

describe("validateContour", () => {
  it("accepts a square, a square with a hole and an island inside the hole", () => {
    expect(validateContour({ rings: [square(0, 0, 100)] })).toBeNull();
    expect(validateContour({ rings: [square(0, 0, 100), square(20, 20, 60)] })).toBeNull();
    expect(validateContour({ rings: [square(0, 0, 100), square(20, 20, 60), square(40, 40, 20)] })).toBeNull();
  });

  it("refuses a ring with fewer than 3 points", () => {
    expect(validateContour({ rings: [{ points: [[0, 0], [1, 1]] }] })).toMatchObject({ kind: "too_few_points", ring: 0 });
    expect(validateContour({ rings: [] })).toMatchObject({ kind: "too_few_points" });
  });

  it("refuses a ring without area", () => {
    expect(validateContour({ rings: [{ points: [[0, 0], [5, 5], [10, 10]] }] })).toMatchObject({ kind: "no_area" });
  });

  it("refuses a bow tie and names the crossing", () => {
    const bow: Kontur = { rings: [{ points: [[0, 0], [10, 10], [10, 0], [0, 10]] }] };
    const problem = validateContour(bow);
    expect(problem).toMatchObject({ kind: "self_intersection", ring: 0 });
    expect(problem!.at[0]).toBeCloseTo(5);
    expect(problem!.at[1]).toBeCloseTo(5);
  });

  it("refuses two rings that cross each other", () => {
    expect(validateContour({ rings: [square(0, 0, 10), square(5, 5, 10)] })).toMatchObject({ kind: "rings_intersect", ring: 1 });
  });

  it("refuses points that are not numbers", () => {
    expect(validateContour({ rings: [{ points: [[0, 0], [NaN, 1], [3, 3]] }] })).toMatchObject({ kind: "not_finite" });
  });

  it("accepts a concave ring with a shared corner and does not mistake neighbours for crossings", () => {
    const l: Kontur = { rings: [{ points: [[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]] }] };
    expect(validateContour(l)).toBeNull();
  });
});

describe("nestRings and contourArea", () => {
  const nested: Kontur = { rings: [square(0, 0, 100), square(20, 20, 60), square(40, 40, 20), square(200, 0, 10)] };

  it("finds depth and parent of every ring", () => {
    expect(nestRings(nested).map(({ depth, parent }) => [depth, parent])).toEqual([[0, null], [1, 0], [2, 1], [0, null]]);
  });

  it("subtracts holes and adds islands again under the even-odd rule", () => {
    expect(contourArea(nested)).toBe(100 * 100 - 60 * 60 + 20 * 20 + 10 * 10);
  });
});

describe("toOrigin", () => {
  it("moves the bounding box to (0, 0) and keeps the shape", () => {
    const moved = toOrigin({ rings: [{ points: [[10, 20], [30, 20], [30, 25], [10, 25]] }] });
    expect(moved.rings[0]!.points).toEqual([[0, 0], [20, 0], [20, 5], [0, 5]]);
  });

  it("leaves an empty contour alone", () => {
    expect(toOrigin({ rings: [] })).toEqual({ rings: [] });
  });
});
