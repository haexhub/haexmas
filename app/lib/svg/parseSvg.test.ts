// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contourArea, validateContour } from "~/lib/geometry/contour";
import { LARGE_POINT_COUNT, MAX_TEXT_LENGTH, parseSvg, parseSvgPath } from "./parseSvg";

const fixture = (name: string) => readFileSync(join(__dirname, "../../../tests/fixtures/svg", name), "utf8");

describe("parseSvg", () => {
  it("reads a rectangle at the origin with y pointing up", () => {
    const { kontur, bounds } = parseSvg(fixture("rect.svg"));
    expect(bounds).toMatchObject({ minX: 0, minY: 0, width: 80, height: 40 });
    expect(contourArea(kontur)).toBeCloseTo(3200);
    expect(validateContour(kontur)).toBeNull();
  });

  it("flips y: a point near the top of the drawing ends up with a high y", () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0H10V2L5 10L0 2Z"/></svg>';
    const { kontur } = parseSvg(svg);
    const ys = kontur.rings[0]!.points.map((p) => p[1]);
    // The apex (y=10 in SVG, pointing down) was the lowest point, so it is y=0 here and the flat edge is on top.
    expect(Math.min(...ys)).toBe(0);
    expect(kontur.rings[0]!.points.filter((p) => p[1] === 8)).toHaveLength(2);
  });

  it("uses millimetres from width and viewBox: a 20 mm circle from a 10 unit viewBox", () => {
    const { bounds } = parseSvg(fixture("circle-mm.svg"));
    expect(bounds.width).toBeCloseTo(20, 1);
    expect(bounds.height).toBeCloseTo(20, 1);
  });

  it("makes outline and hole out of two sub-paths of one path", () => {
    const { kontur } = parseSvg(fixture("frame-with-hole.svg"));
    expect(kontur.rings).toHaveLength(2);
    expect(contourArea(kontur)).toBeCloseTo(100 * 100 - 60 * 60);
    expect(validateContour(kontur)).toBeNull();
  });

  it("cuts curves into segments within the tolerance and a finer tolerance gives more points", () => {
    const coarse = parseSvg(fixture("curves.svg"), { maxDeviation: 1 });
    const fine = parseSvg(fixture("curves.svg"), { maxDeviation: 0.01 });
    expect(fine.pointCount).toBeGreaterThan(coarse.pointCount);
    expect(fine.bounds.width).toBeCloseTo(100, 0);
    expect(validateContour(fine.kontur)).toBeNull();
  });

  it("applies the transforms of groups and elements, ignores text and defs, and says so", () => {
    const { bounds, warnings } = parseSvg(fixture("grouped.svg"));
    expect(bounds).toMatchObject({ width: 20, height: 20 });
    expect(warnings).toEqual(["The element <text> is not a shape and was ignored."]);
  });

  it("reports a broken file and a file that is not an SVG", () => {
    expect(() => parseSvg(fixture("broken.svg"))).toThrow(/not a readable SVG/);
    expect(() => parseSvg(fixture("not-svg.svg"))).toThrow(/not a readable SVG/);
    expect(() => parseSvg("")).toThrow(/not a readable SVG/);
  });

  it("refuses an SVG without any shape with an area", () => {
    expect(() => parseSvg(fixture("empty.svg"))).toThrow(expect.objectContaining({ code: "invalid_contour" }));
  });

  it("warns about a very large contour and refuses a huge file", () => {
    const points = Array.from({ length: LARGE_POINT_COUNT + 10 }, (_, i) => {
      const a = (i / (LARGE_POINT_COUNT + 10)) * Math.PI * 2;
      return `${(500 * Math.cos(a)).toFixed(3)},${(500 * Math.sin(a)).toFixed(3)}`;
    }).join(" ");
    const { warnings } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><polygon points="${points}"/></svg>`);
    expect(warnings.some((w) => /points/.test(w))).toBe(true);
    expect(() => parseSvg("x".repeat(MAX_TEXT_LENGTH + 1))).toThrow(/larger than/);
  });

  it("closes an open path and says so", () => {
    const { kontur, warnings } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0L10 0L10 10"/></svg>');
    expect(kontur.rings[0]!.points).toHaveLength(3);
    expect(warnings).toContain("An open path was closed.");
  });

  it("makes rounded rectangles and ellipses", () => {
    const { bounds } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><rect width="40" height="20" rx="5"/><ellipse cx="60" cy="10" rx="10" ry="5"/></svg>');
    expect(bounds.width).toBeCloseTo(70, 1);
  });
});

describe("parseSvgPath", () => {
  it("reads a bare path and refuses garbage", () => {
    expect(parseSvgPath("M0 0H30V20H0Z").bounds).toMatchObject({ width: 30, height: 20 });
    expect(() => parseSvgPath("hello")).toThrow();
    expect(() => parseSvgPath("M0 0H30V20H0Z", { maxDeviation: 0 })).toThrow(/maxDeviation/);
  });
});
