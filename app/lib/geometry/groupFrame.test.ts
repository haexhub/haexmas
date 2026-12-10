import { describe, expect, it } from "vitest";
import type { Point } from "./contour";
import { fromLocal, mapPartPlacement, mapPoint, toLocal, wrapAngle, type GroupFrame } from "./groupFrame";
import { anchorPoint, placeContour } from "./placement";
import { contourBounds } from "./contour";

const contour = { rings: [{ points: [[0, 0], [30, 0], [30, 10], [10, 25], [0, 10]] as Point[] }] };
const frame = (over: Partial<GroupFrame> = {}): GroupFrame => ({ x: 50, y: 20, rotation: 0, scale: 1, mirror: false, ...over });
const near = (a: Point, b: Point) => {
  expect(a[0]).toBeCloseTo(b[0], 6);
  expect(a[1]).toBeCloseTo(b[1], 6);
};

describe("group frame", () => {
  it("converts to local coordinates and back", () => {
    const f = frame({ rotation: 33, scale: 1.7, mirror: true });
    near(fromLocal(f, toLocal(f, [12, -4])), [12, -4]);
  });

  it("translates, rotates about the anchor and scales about the anchor", () => {
    near(mapPoint(frame(), frame({ x: 60, y: 25 }), [50, 20]), [60, 25]);
    near(mapPoint(frame(), frame({ rotation: 90 }), [60, 20]), [50, 30]);
    near(mapPoint(frame(), frame({ scale: 2 }), [60, 20]), [70, 20]);
    near(mapPoint(frame(), frame({ mirror: true }), [60, 20]), [40, 20]);
  });

  // The strong check: the contour of a part, placed by the mapped placement, is the mapped contour of the placed part.
  it.each([
    ["move", frame({ x: 70, y: -5 })],
    ["rotate", frame({ rotation: 40 })],
    ["scale", frame({ scale: 1.5 })],
    ["mirror", frame({ mirror: true })],
    ["everything", frame({ x: 10, y: 99, rotation: -75, scale: 0.6, mirror: true })],
  ])("keeps the shape of a part where the group takes it: %s", (_name, to) => {
    for (const from of [frame(), frame({ rotation: 25, scale: 2, mirror: true })]) {
      for (const mirror of [false, true]) {
        const part = { x: 62, y: 33, rotation: 17, scaleX: 1.2, scaleY: 0.8, mirror, anchorX: 0.5, anchorY: 0 };
        const mapped = { ...part, ...mapPartPlacement(from, to, part) };
        const before = placeContour(contour, part);
        const after = placeContour(contour, mapped);
        before.rings[0]!.points.forEach((p, i) => near(after.rings[0]!.points[i]!, mapPoint(from, to, p)));
      }
    }
  });

  it("puts the anchor of the part exactly on the mapped anchor", () => {
    const part = { x: 62, y: 33, rotation: 0, scaleX: 1, scaleY: 1, mirror: false };
    const to = frame({ rotation: 90, x: 0, y: 0 });
    const mapped = mapPartPlacement(frame(), to, part);
    near([mapped.x, mapped.y], mapPoint(frame(), to, [62, 33]));
    const bounds = contourBounds(contour)!;
    expect(anchorPoint(bounds, { anchorX: 0.5, anchorY: 0 })[0]).toBeCloseTo(15);
  });

  it("wraps angles", () => {
    expect(wrapAngle(190)).toBe(-170);
    expect(wrapAngle(-180)).toBe(180);
    expect(wrapAngle(720)).toBe(0);
  });
});
