import { describe, expect, it } from "vitest";
import { snapMove } from "./snap";

const box = (minX: number, minY: number, maxX: number, maxY: number) => ({ minX, minY, maxX, maxY });

describe("snapMove", () => {
  const other = box(100, 0, 140, 40);

  it("pulls an edge onto the edge of another part and draws a guide", () => {
    const r = snapMove(box(58, 10, 98.5, 30), { tolerance: 3, targets: [other] });
    expect(r.dx).toBeCloseTo(1.5);
    expect(r.guides[0]).toMatchObject({ axis: "x", at: 100 });
  });

  it("pulls the middle onto the middle", () => {
    const r = snapMove(box(112, 100, 124, 110), { tolerance: 3, targets: [other] });
    expect(r.dx).toBeCloseTo(2);
  });

  it("does not pull beyond the tolerance", () => {
    expect(snapMove(box(50, 100, 60, 110), { tolerance: 3, targets: [other] })).toEqual({ dx: 0, dy: 0, guides: [] });
  });

  it("snaps both axes independently", () => {
    const r = snapMove(box(97, 41, 99, 43), { tolerance: 3, targets: [other] });
    expect(r.dx).toBeCloseTo(1);
    expect(r.dy).toBeCloseTo(-1);
    expect(r.guides).toHaveLength(2);
  });

  it("falls back to the grid, without a guide, when no part is near", () => {
    const r = snapMove(box(10.4, 20.3, 30.4, 30.2), { tolerance: 1, targets: [], grid: 5 });
    expect(r.dx).toBeCloseTo(-0.4);
    expect(r.dy).toBeCloseTo(-0.2);
    expect(r.guides).toEqual([]);
  });

  it("prefers parts over the grid", () => {
    const r = snapMove(box(97.5, 0, 98.8, 5), { tolerance: 3, targets: [other], grid: 5 });
    expect(r.dx).toBeCloseTo(1.2);
  });

  it("does nothing while the key is held that switches snapping off", () => {
    expect(snapMove(box(99, 0, 99.5, 5), { tolerance: 3, targets: [other], grid: 5, disabled: true })).toEqual({ dx: 0, dy: 0, guides: [] });
  });
});
