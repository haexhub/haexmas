import { beforeAll, describe, expect, it } from "vitest";
import { mulberry32 } from "~~/tests/helpers/random";
import type { Kontur } from "~/lib/document/types";
import { area, difference, initGeometry, intersection, offset, union } from "./clipperAdapter";
import { contourArea, validateContour, type Point } from "./contour";

/**
 * The bench for the geometry library (research R6, task T022). It checks what the checks of this
 * extension rely on: part outside a rectangle, overlap, thin webs, islands, and a few cases where
 * polygon libraries are known to go wrong. A replacement library has to pass all of it.
 */

const rect = (x: number, y: number, w: number, h: number): Kontur => ({
  rings: [{ points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] }],
});

const circle = (cx: number, cy: number, r: number, n = 200): Kontur => ({
  rings: [{ points: Array.from({ length: n }, (_, i): Point => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]) }],
});

const merge = (...parts: Kontur[]): Kontur => ({ rings: parts.flatMap((p) => p.rings) });

beforeAll(initGeometry);

describe("area", () => {
  it("measures a square, a square with a hole and an island in the hole", () => {
    expect(area(rect(0, 0, 100, 100))).toBeCloseTo(10000);
    expect(area(merge(rect(0, 0, 100, 100), rect(20, 20, 60, 60)))).toBeCloseTo(10000 - 3600);
    expect(area(merge(rect(0, 0, 100, 100), rect(20, 20, 60, 60), rect(40, 40, 20, 20)))).toBeCloseTo(10000 - 3600 + 400);
  });

  it("agrees with the plain even-odd area of the contour module", () => {
    const k = merge(rect(0, 0, 50, 30), rect(10, 10, 10, 10));
    expect(area(k)).toBeCloseTo(contourArea(k));
  });
});

describe("part outside the build space (difference with the rectangle)", () => {
  const space = rect(0, 0, 600, 400);

  it("is empty for a part fully inside", () => {
    expect(area(difference(rect(100, 100, 50, 50), space))).toBe(0);
  });

  it("returns the protruding piece for a part partly outside", () => {
    expect(area(difference(rect(580, 100, 50, 50), space))).toBeCloseTo(30 * 50);
  });

  it("returns the whole part when it lies outside", () => {
    expect(area(difference(rect(700, 0, 10, 10), space))).toBeCloseTo(100);
  });

  it("does not report a part that touches the edge exactly", () => {
    expect(area(difference(rect(550, 0, 50, 50), space))).toBe(0);
  });

  it("works for a curved part", () => {
    const protrusion = area(difference(circle(0, 200, 20), space));
    expect(protrusion).toBeCloseTo(Math.PI * 400 / 2, -1);
  });
});

describe("overlap (intersection)", () => {
  it("measures the shared area", () => {
    expect(area(intersection(rect(0, 0, 10, 10), rect(5, 5, 10, 10)))).toBeCloseTo(25);
  });

  it("is empty for parts that only touch along an edge or at a corner", () => {
    expect(area(intersection(rect(0, 0, 10, 10), rect(10, 0, 10, 10)))).toBe(0);
    expect(area(intersection(rect(0, 0, 10, 10), rect(10, 10, 10, 10)))).toBe(0);
  });

  it("respects holes: a part inside the hole of another does not overlap it", () => {
    const frame = merge(rect(0, 0, 100, 100), rect(20, 20, 60, 60));
    expect(area(intersection(frame, rect(30, 30, 10, 10)))).toBe(0);
    expect(area(intersection(frame, rect(10, 10, 20, 20)))).toBeCloseTo(20 * 20 - 10 * 10);
  });
});

describe("combining", () => {
  it("handles identical and coincident edges", () => {
    expect(area(difference(rect(0, 0, 10, 10), rect(0, 0, 10, 10)))).toBe(0);
    expect(area(union(rect(0, 0, 10, 10), rect(10, 0, 10, 10)))).toBeCloseTo(200);
  });

  it("keeps a hole that touches the outer ring in one point", () => {
    const k: Kontur = { rings: [rect(0, 0, 100, 100).rings[0]!, { points: [[0, 50], [30, 20], [30, 80]] }] };
    expect(area(k)).toBeCloseTo(10000 - 0.5 * 60 * 30);
  });

  it("returns valid contours", () => {
    const out = difference(rect(0, 0, 100, 100), rect(20, 20, 60, 60));
    expect(out.rings).toHaveLength(2);
    expect(validateContour(out)).toBeNull();
  });

  it("satisfies area(A∩B) + area(A\\B) = area(A) for random star-shaped polygons", () => {
    const random = mulberry32(42);
    const star = (): Kontur => {
      const n = 12 + Math.floor(random() * 30);
      const cx = random() * 40;
      const cy = random() * 40;
      return { rings: [{ points: Array.from({ length: n }, (_, i): Point => {
        const r = 10 + random() * 30;
        const a = (i / n) * 2 * Math.PI;
        return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
      }) }] };
    };
    for (let i = 0; i < 60; i++) {
      const a = star();
      const b = star();
      const total = area(intersection(a, b)) + area(difference(a, b));
      expect(total).toBeCloseTo(area(a), 1);
    }
  });
});

describe("offset (thin web detection)", () => {
  const strip = (width: number): Kontur => rect(0, 0, 100, width);

  it("shrinks a strip to nothing when it is thinner than twice the shrink", () => {
    expect(area(offset(strip(1), -0.75))).toBe(0);
    expect(area(offset(strip(3), -1))).toBeCloseTo(98 * 1);
  });

  it("finds a thin web by opening: shrink by half the minimum width, then grow back", () => {
    const minWeb = 1.5;
    const opened = (k: Kontur) => offset(offset(k, -minWeb / 2), minWeb / 2);
    // A 40 mm block with a 0.8 mm wide and a 3 mm wide arm: only the thin arm disappears.
    const block: Kontur = { rings: [{ points: [[0, 0], [40, 0], [40, 40], [0, 40]] }] };
    const thinArm = rect(40, 10, 30, 0.8);
    const thickArm = rect(40, 25, 30, 3);
    const part = union(union(block, thinArm), thickArm);
    const missing = difference(part, opened(part));
    expect(area(missing)).toBeCloseTo(30 * 0.8, 0);
    expect(area(intersection(missing, thickArm))).toBeLessThan(0.5);
  });

  it("leaves a part with wide webs untouched by the opening", () => {
    const frame = merge(rect(0, 0, 100, 100), rect(10, 10, 80, 80));
    const opened = offset(offset(frame, -0.75), 0.75);
    expect(area(difference(frame, opened))).toBeCloseTo(0, 1);
  });

  it("grows a contour and moves hole walls the other way", () => {
    expect(area(offset(rect(0, 0, 10, 10), 1))).toBeCloseTo(144);
    const frame = merge(rect(0, 0, 100, 100), rect(20, 20, 60, 60));
    expect(area(offset(frame, 1))).toBeCloseTo(102 * 102 - 58 * 58);
  });
});
