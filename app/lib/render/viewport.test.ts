import { describe, expect, it } from "vitest";
import { MAX_SCALE, MIN_SCALE, centerOn, fitBox, panBy, pinch, toPlane, toScreen, viewMatrix, wheelFactor, zoomAt, type Viewport } from "./viewport";

const view: Viewport = { scale: 2, tx: 100, ty: 400 };

describe("viewport", () => {
  it("maps the plane to the screen with y up, and back", () => {
    expect(toScreen(view, 10, 20)).toEqual({ x: 120, y: 360 });
    expect(toPlane(view, 120, 360)).toEqual({ x: 10, y: 20 });
    for (const [x, y] of [[0, 0], [123.4, -5.6], [-50, 300]] as const) {
      const s = toScreen(view, x, y);
      const p = toPlane(view, s.x, s.y);
      expect(p.x).toBeCloseTo(x, 9);
      expect(p.y).toBeCloseTo(y, 9);
    }
  });

  it("zooms to the pointer: the point under it does not move", () => {
    const before = toPlane(view, 300, 250);
    const zoomed = zoomAt(view, 300, 250, 1.7);
    expect(zoomed.scale).toBeCloseTo(3.4, 9);
    const after = toPlane(zoomed, 300, 250);
    expect(after.x).toBeCloseTo(before.x, 9);
    expect(after.y).toBeCloseTo(before.y, 9);
  });

  it("keeps the scale within limits and the point still fixed at the limit", () => {
    expect(zoomAt(view, 0, 0, 1e9).scale).toBe(MAX_SCALE);
    expect(zoomAt(view, 0, 0, 1e-9).scale).toBe(MIN_SCALE);
    const before = toPlane(view, 50, 60);
    const at = toPlane(zoomAt(view, 50, 60, 1e9), 50, 60);
    expect(at.x).toBeCloseTo(before.x, 6);
  });

  it("pans by screen pixels", () => {
    expect(panBy(view, 15, -5)).toEqual({ scale: 2, tx: 115, ty: 395 });
  });

  it("fits a box centred with a margin, in both orientations", () => {
    const wide = fitBox({ x: 0, y: 0, width: 600, height: 400 }, 1000, 800, 50);
    expect(wide.scale).toBeCloseTo(900 / 600, 9);
    const c = toScreen(wide, 300, 200);
    expect(c.x).toBeCloseTo(500, 9);
    expect(c.y).toBeCloseTo(400, 9);
    const tall = fitBox({ x: -50, y: 10, width: 100, height: 1000 }, 1000, 800, 0);
    expect(tall.scale).toBeCloseTo(0.8, 9);
    expect(toScreen(tall, 0, 510).y).toBeCloseTo(400, 9);
  });

  it("does not fail for an empty box", () => {
    const fit = fitBox({ x: 0, y: 0, width: 0, height: 0 }, 500, 500);
    expect(Number.isFinite(fit.scale)).toBe(true);
    expect(fit.scale).toBeLessThanOrEqual(MAX_SCALE);
  });

  it("writes the matrix the drawing group uses", () => {
    expect(viewMatrix(view)).toBe("matrix(2 0 0 -2 100 400)");
  });

  it("zooms in for a wheel turned away from you and out the other way, within one step", () => {
    expect(wheelFactor(-100)).toBeGreaterThan(1);
    expect(wheelFactor(100)).toBeLessThan(1);
    expect(wheelFactor(100) * wheelFactor(-100)).toBeCloseTo(1, 9);
    expect(wheelFactor(99999)).toBe(wheelFactor(200));
  });

  it("measures two touch points", () => {
    expect(pinch({ x: 0, y: 0 }, { x: 30, y: 40 })).toEqual({ distance: 50, cx: 15, cy: 20 });
  });

  it("centres a point and zooms in only as far as the minimum scale asks", () => {
    const v = { scale: 1, tx: 0, ty: 0 };
    const c = centerOn(v, 50, 20, 400, 300, 4);
    expect(c.scale).toBe(4);
    expect(toScreen(c, 50, 20)).toEqual({ x: 200, y: 150 });
    expect(centerOn({ scale: 8, tx: 0, ty: 0 }, 50, 20, 400, 300, 4).scale).toBe(8);
  });
});
