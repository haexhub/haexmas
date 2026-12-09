// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { shapeContour } from "./shapes";
import { makePreview } from "./preview";

describe("makePreview", () => {
  it("draws the contour in a viewBox of its own size, filled with currentColor", () => {
    const svg = makePreview(shapeContour({ kind: "rect", width: 40, height: 20 }, 0.05));
    expect(svg).toContain('viewBox="0 0 40 20"');
    expect(svg).toContain('fill="currentColor"');
    expect(svg).toContain('fill-rule="evenodd"');
    expect(svg).toContain("M0 0L40 0L40 20L0 20Z");
  });

  it("is valid SVG that a parser reads", () => {
    const doc = new DOMParser().parseFromString(makePreview(shapeContour({ kind: "ellipse", width: 30, height: 30 }, 0.05)), "image/svg+xml");
    expect(doc.querySelector("parsererror")).toBeNull();
    expect(doc.documentElement.localName).toBe("svg");
  });

  it("stays short for a contour with a lot of points", () => {
    const big = shapeContour({ kind: "ellipse", width: 300, height: 300 }, 0.0001);
    expect(big.rings[0]!.points.length).toBe(720);
    expect(makePreview(big).length).toBeLessThan(6500);
  });

  it("is empty for an empty contour", () => {
    expect(makePreview({ rings: [] })).toBe("");
  });

  it("keeps holes open (two rings in one path)", () => {
    const frame = {
      rings: [
        { points: [[0, 0], [20, 0], [20, 20], [0, 20]] as [number, number][] },
        { points: [[5, 5], [15, 5], [15, 15], [5, 15]] as [number, number][] },
      ],
    };
    expect(makePreview(frame).match(/M/g)).toHaveLength(2);
  });
});
