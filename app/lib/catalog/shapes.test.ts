import { describe, expect, it } from "vitest";
import { failure } from "~~/tests/helpers/failure";
import { contourArea, contourBounds, validateContour } from "~/lib/geometry/contour";
import { ellipseSegments, shapeContour } from "./shapes";

describe("shapeContour", () => {
  it("builds a rectangle of the given size", () => {
    const contour = shapeContour({ kind: "rect", width: 40, height: 20 }, 0.05);
    expect(contourBounds(contour)).toMatchObject({ minX: 0, minY: 0, width: 40, height: 20 });
    expect(contourArea(contour)).toBe(800);
  });

  it("builds an ellipse whose polygon stays within the deviation", () => {
    const contour = shapeContour({ kind: "ellipse", width: 100, height: 60 }, 0.05);
    const bounds = contourBounds(contour)!;
    expect(bounds.width).toBeCloseTo(100, 1);
    expect(bounds.height).toBeCloseTo(60, 1);
    // Area of the ellipse is pi * 50 * 30; the inscribed polygon is slightly smaller, by about 0.1 %.
    const exact = Math.PI * 50 * 30;
    expect(contourArea(contour)).toBeLessThan(exact);
    expect(contourArea(contour)).toBeGreaterThan(exact * 0.995);
    expect(validateContour(contour)).toBeNull();
  });

  it("uses more points for a tighter deviation and caps the count", () => {
    expect(ellipseSegments(50, 0.01)).toBeGreaterThan(ellipseSegments(50, 0.5));
    expect(ellipseSegments(50, 1e-9)).toBe(720);
    expect(ellipseSegments(1, 5)).toBe(16);
  });

  it("builds a regular polygon with the given corners, valid and without self-crossing", () => {
    const hexagon = shapeContour({ kind: "polygon", width: 20, height: 20, sides: 6 }, 0.05);
    expect(hexagon.rings[0]!.points).toHaveLength(6);
    expect(validateContour(hexagon)).toBeNull();
    expect(contourBounds(hexagon)!.height).toBeCloseTo(20, 5);
  });

  it("inscribes a polygon in the ellipse of the given size, so its outline can be smaller", () => {
    const triangle = contourBounds(shapeContour({ kind: "polygon", width: 30, height: 55, sides: 3 }, 0.05))!;
    // The top corner touches the ellipse; the base corners sit at 30 degrees below the centre line.
    expect(triangle.width).toBeCloseTo(30 * Math.cos(Math.PI / 6), 4);
    expect(triangle.height).toBeCloseTo(55 * 0.75, 4);
  });

  it("rejects sizes of 0 and a polygon without enough sides", () => {
    expect(failure(() => shapeContour({ kind: "rect", width: 0, height: 5 }, 0.05)).path).toBe("args.shape.width");
    expect(failure(() => shapeContour({ kind: "ellipse", width: 5, height: -1 }, 0.05)).path).toBe("args.shape.height");
    expect(failure(() => shapeContour({ kind: "polygon", width: 5, height: 5 }, 0.05)).path).toBe("args.shape.sides");
    expect(failure(() => shapeContour({ kind: "polygon", width: 5, height: 5, sides: 2 }, 0.05)).code).toBe("invalid_input");
  });
});
