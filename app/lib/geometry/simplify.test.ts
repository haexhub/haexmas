import { describe, expect, it } from "vitest";
import type { Point } from "./contour";
import { ringArea } from "./contour";
import { simplifyRing } from "./simplify";

const circle = (n: number, r = 50): Point[] =>
  Array.from({ length: n }, (_, k) => [r * Math.cos((2 * Math.PI * k) / n), r * Math.sin((2 * Math.PI * k) / n)]);

describe("simplifyRing", () => {
  it("removes points on straight edges and keeps the corners", () => {
    const square: Point[] = [[0, 0], [5, 0], [10, 0], [10, 5], [10, 10], [5, 10], [0, 10], [0, 5]];
    expect(simplifyRing(square, 0.01)).toHaveLength(4);
  });

  it("thins a fine circle and keeps its area within the tolerance", () => {
    const fine = circle(2000);
    const thin = simplifyRing(fine, 0.2);
    expect(thin.length).toBeLessThan(200);
    expect(thin.length).toBeGreaterThan(20);
    expect(Math.abs(ringArea(thin)) / Math.abs(ringArea(fine))).toBeGreaterThan(0.99);
  });

  it("leaves every original point within the tolerance of the result", () => {
    const fine = circle(500);
    const thin = simplifyRing(fine, 0.5);
    for (const p of fine) {
      let best = Infinity;
      for (let i = 0; i < thin.length; i++) {
        const a = thin[i]!;
        const b = thin[(i + 1) % thin.length]!;
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
        best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
      }
      expect(best).toBeLessThanOrEqual(0.5 + 1e-9);
    }
  });

  it("returns triangles and tolerance 0 unchanged, and never fewer than 3 points", () => {
    const triangle: Point[] = [[0, 0], [10, 0], [5, 8]];
    expect(simplifyRing(triangle, 100)).toEqual(triangle);
    expect(simplifyRing(circle(50), 0)).toHaveLength(50);
    expect(simplifyRing(circle(50), 1000).length).toBeGreaterThanOrEqual(3);
  });

  it("handles a ring with 100000 points without overflowing the stack", () => {
    expect(simplifyRing(circle(100_000), 0.5).length).toBeLessThan(500);
  });
});
