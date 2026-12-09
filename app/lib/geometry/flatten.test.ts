import { describe, expect, it } from "vitest";
import type { Point } from "./contour";
import { flattenCubic, flattenQuad } from "./flatten";

const cubicAt = (p: Point[], t: number): Point => {
  const u = 1 - t;
  return [
    u ** 3 * p[0]![0] + 3 * u * u * t * p[1]![0] + 3 * u * t * t * p[2]![0] + t ** 3 * p[3]![0],
    u ** 3 * p[0]![1] + 3 * u * u * t * p[1]![1] + 3 * u * t * t * p[2]![1] + t ** 3 * p[3]![1],
  ];
};

const distanceToPolyline = (point: Point, line: Point[]): number => {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = line[i]!;
    const [bx, by] = line[i + 1]!;
    const dx = bx - ax;
    const dy = by - ay;
    const t = dx === 0 && dy === 0 ? 0 : Math.max(0, Math.min(1, ((point[0] - ax) * dx + (point[1] - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(point[0] - (ax + t * dx), point[1] - (ay + t * dy)));
  }
  return best;
};

describe("flattenCubic", () => {
  const curve: Point[] = [[0, 0], [0, 50], [100, 50], [100, 0]];

  it.each([0.5, 0.05, 0.01])("stays within %s mm of the curve", (tolerance) => {
    const line = [curve[0]!, ...flattenCubic(curve[0]!, curve[1]!, curve[2]!, curve[3]!, tolerance)];
    let worst = 0;
    for (let i = 0; i <= 2000; i++) worst = Math.max(worst, distanceToPolyline(cubicAt(curve, i / 2000), line));
    expect(worst).toBeLessThanOrEqual(tolerance);
  });

  it("uses more segments for a smaller tolerance and ends exactly on the end point", () => {
    const coarse = flattenCubic(curve[0]!, curve[1]!, curve[2]!, curve[3]!, 1);
    const fine = flattenCubic(curve[0]!, curve[1]!, curve[2]!, curve[3]!, 0.01);
    expect(fine.length).toBeGreaterThan(coarse.length);
    expect(fine.at(-1)).toEqual([100, 0]);
  });

  it("gives a single segment for a straight cubic", () => {
    expect(flattenCubic([0, 0], [10, 0], [20, 0], [30, 0], 0.05)).toEqual([[30, 0]]);
  });

  it("copes with a degenerate curve whose end points coincide", () => {
    const out = flattenCubic([5, 5], [20, 5], [20, 20], [5, 5], 0.05);
    expect(out.at(-1)).toEqual([5, 5]);
    expect(out.length).toBeGreaterThan(2);
  });
});

describe("flattenQuad", () => {
  it("stays within the tolerance of the quadratic curve", () => {
    const [p0, p1, p2]: Point[] = [[0, 0], [50, 100], [100, 0]];
    const line = [p0!, ...flattenQuad(p0!, p1!, p2!, 0.05)];
    let worst = 0;
    for (let i = 0; i <= 2000; i++) {
      const t = i / 2000;
      const u = 1 - t;
      const point: Point = [u * u * p0![0] + 2 * u * t * p1![0] + t * t * p2![0], u * u * p0![1] + 2 * u * t * p1![1] + t * t * p2![1]];
      worst = Math.max(worst, distanceToPolyline(point, line));
    }
    expect(worst).toBeLessThanOrEqual(0.05);
  });
});
