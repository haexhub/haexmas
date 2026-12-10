import { beforeAll, describe, expect, it } from "vitest";
import { box, checkDoc, rect, shape } from "~~/tests/helpers/checkDoc";
import { initGeometry } from "~/lib/geometry/clipperAdapter";
import { runChecks } from "./run";

beforeAll(initGeometry);
const only = async (doc: ReturnType<typeof checkDoc>, kind: string) => (await runChecks(doc, "p1", [kind])).findings;

describe("outside_bounds", () => {
  it("reports a part that reaches over the right edge, with the place of the part outside", async () => {
    const found = await only(checkDoc([{ fassung: shape(rect(40, 30)), x: 290, y: 0 }]), "outside_bounds");
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ kind: "outside_bounds", severity: "error", itemId: "p0", at: { x: 305, y: 15 }, data: { over: 10 } });
  });

  it("reports a part below the bottom edge", async () => {
    const found = await only(checkDoc([{ fassung: shape(rect(20, 20)), x: 50, y: -5 }]), "outside_bounds");
    expect(found[0]?.data.over).toBe(5);
  });

  it("is silent for a part on the edge", async () => {
    expect(await only(checkDoc([{ fassung: shape(rect(40, 30)), x: 280, y: 0 }]), "outside_bounds")).toEqual([]);
  });

  it("does nothing without a build space", async () => {
    const doc = checkDoc([{ fassung: shape(rect(40, 30)), x: 9000, y: 0 }], { project: { boundsW: null, boundsH: null } });
    expect(await only(doc, "outside_bounds")).toEqual([]);
  });

  it("sees a part reaching out after rotation", async () => {
    const found = await only(checkDoc([{ fassung: shape(rect(100, 10)), x: 20, y: 100, rotation: 90 }]), "outside_bounds");
    expect(found).toHaveLength(0);
    const out = await only(checkDoc([{ fassung: shape(rect(100, 10)), x: 20, y: 160, rotation: 90 }]), "outside_bounds");
    expect(out).toHaveLength(1);
  });

  it("ignores a hidden part", async () => {
    expect(await only(checkDoc([{ fassung: shape(rect(40, 30)), x: 290, y: 0, visible: false }]), "outside_bounds")).toEqual([]);
  });

  it("measures the outside part of a contour with a hole by the outer ring", async () => {
    const frame = { rings: [box(0, 0, 60, 60), box(10, 10, 50, 50)] };
    const found = await only(checkDoc([{ fassung: shape(frame), x: 285, y: 0 }]), "outside_bounds");
    expect(found).toHaveLength(1);
  });
});
