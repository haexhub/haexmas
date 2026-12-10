import { describe, expect, it } from "vitest";
import { handlePoint, moveBy, normalizeAngle, resizeKeepingAnchor, rotateByPointer, scaleByHandle, toLocal, toPlane, type Frame } from "./transform";

const contour = { rings: [{ points: [[0, 0], [40, 0], [40, 20], [0, 20]] as [number, number][] }] };
const frame = (over: Partial<Frame> = {}): Frame => ({ contour, x: 100, y: 50, anchorX: 0.5, anchorY: 0, rotation: 0, scaleX: 1, scaleY: 1, mirror: false, ...over });
const near = (a: number, b: number) => expect(a).toBeCloseTo(b, 2);

describe("frame conversion", () => {
  it("goes there and back with rotation and mirror", () => {
    const f = frame({ rotation: 30, mirror: true });
    const back = toLocal(f, toPlane(f, { x: 7, y: -3 }));
    near(back.x, 7);
    near(back.y, -3);
  });
  it("puts the handles on the box", () => {
    const top = handlePoint(frame(), { hx: 0.5, hy: 1 });
    near(top.x, 100);
    near(top.y, 70);
    const corner = handlePoint(frame({ rotation: 90 }), { hx: 1, hy: 1 });
    near(corner.x, 80);
    near(corner.y, 70);
  });
});

describe("scaleByHandle", () => {
  it("keeps the opposite corner where it is and moves the anchor with the box", () => {
    // top right corner (120, 70) dragged to (140, 90): box now 60 x 40 from (80, 50)
    const r = scaleByHandle(frame(), { hx: 1, hy: 1 }, { x: 140, y: 90 }, { proportional: false });
    near(r.scaleX, 1.5);
    near(r.scaleY, 2);
    near(r.x, 110);
    near(r.y, 50);
  });
  it("keeps the foot when the top is dragged, as the anchor sits at the bottom", () => {
    const r = scaleByHandle(frame(), { hx: 0.5, hy: 1 }, { x: 100, y: 90 }, { proportional: true });
    near(r.x, 100);
    near(r.y, 50);
    near(r.scaleX, 2);
    near(r.scaleY, 2);
  });
  it("keeps the proportions with a corner handle", () => {
    const r = scaleByHandle(frame(), { hx: 1, hy: 1 }, { x: 140, y: 60 }, { proportional: true });
    near(r.scaleX, r.scaleY);
    near(r.scaleX, 1.5);
  });
  it("works on a rotated part: the opposite corner stays", () => {
    const f = frame({ rotation: 90 });
    const before = handlePoint(f, { hx: 0, hy: 0 });
    const target = handlePoint(f, { hx: 1, hy: 1 });
    const r = scaleByHandle(f, { hx: 1, hy: 1 }, { x: target.x - 10, y: target.y + 10 }, { proportional: false });
    const after = handlePoint({ ...f, ...r }, { hx: 0, hy: 0 });
    near(after.x, before.x);
    near(after.y, before.y);
  });
  it("snaps to the nearest offered size when sizes are fixed", () => {
    const r = scaleByHandle(frame(), { hx: 1, hy: 1 }, { x: 150, y: 80 }, { proportional: false, sizes: [[40, 20], [80, 40], [120, 60]] });
    near(r.scaleX, 2);
    near(r.scaleY, 2);
  });
  it("never gets smaller than 0.01 mm and rounds to 0.01 mm", () => {
    const r = scaleByHandle(frame(), { hx: 1, hy: 0.5 }, { x: 0, y: 50 }, { proportional: false });
    expect(r.scaleX * 40).toBeCloseTo(0.01, 4);
    const q = scaleByHandle(frame(), { hx: 1, hy: 0.5 }, { x: 133.333, y: 50 }, { proportional: false });
    near(q.scaleX * 40, 53.33);
  });
});

describe("other edits", () => {
  it("resizes about the anchor", () => {
    const r = resizeKeepingAnchor(frame(), 80, 10);
    expect(r).toMatchObject({ x: 100, y: 50, scaleX: 2, scaleY: 0.5 });
  });
  it("rotates about the anchor, with optional steps", () => {
    near(rotateByPointer(frame(), { x: 110, y: 50 }, { x: 100, y: 60 }), 90);
    near(rotateByPointer(frame(), { x: 110, y: 50 }, { x: 109, y: 52 }, 15), 15);
    near(rotateByPointer(frame({ rotation: 170 }), { x: 110, y: 50 }, { x: 100, y: 60 }), -100);
  });
  it("normalises angles", () => {
    expect(normalizeAngle(190)).toBe(-170);
    expect(normalizeAngle(-180)).toBe(180);
    expect(normalizeAngle(360)).toBe(0);
  });
  it("moves by an offset and rounds to 0.01 mm", () => {
    expect(moveBy({ x: 1, y: 2 }, 0.004, 1.239)).toEqual({ x: 1, y: 3.24 });
  });
});
