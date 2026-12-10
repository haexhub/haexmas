import { beforeAll, describe, expect, it } from "vitest";
import { box, checkDoc, shape } from "~~/tests/helpers/checkDoc";
import { initGeometry } from "~/lib/geometry/clipperAdapter";
import { runChecks } from "./run";

beforeAll(initGeometry);
const found = async (doc: ReturnType<typeof checkDoc>, kind: string) => (await runChecks(doc, "p1", [kind])).findings;

describe("loose_island", () => {
  it("reports a piece that lies in a hole, at the place of the piece", async () => {
    const frame = { rings: [box(0, 0, 60, 60), box(10, 10, 50, 50), box(20, 20, 40, 40)] };
    const out = await found(checkDoc([{ fassung: shape(frame), x: 130, y: 10 }]), "loose_island");
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ kind: "loose_island", severity: "error", itemId: "p0", at: { x: 130, y: 40 } });
  });

  it("is silent for a hole without an island and for two separate pieces", async () => {
    expect(await found(checkDoc([{ fassung: shape({ rings: [box(0, 0, 60, 60), box(10, 10, 50, 50)] }), x: 100, y: 10 }]), "loose_island")).toEqual([]);
    expect(await found(checkDoc([{ fassung: shape({ rings: [box(0, 0, 20, 20), box(30, 0, 50, 20)] }), x: 100, y: 10 }]), "loose_island")).toEqual([]);
  });
});

describe("invalid_contour", () => {
  const bowtie = { rings: [{ points: [[0, 0], [20, 20], [20, 0], [0, 20]] as [number, number][] }] };

  it("reports a contour that crosses itself, at the crossing", async () => {
    const out = await found(checkDoc([{ fassung: shape(bowtie), x: 150, y: 30 }]), "invalid_contour");
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ kind: "invalid_contour", severity: "error", data: { reason: "self_intersection" } });
    expect(out[0]!.at.x).toBeCloseTo(150, 0);
  });

  it("leaves such a part out of the geometry checks", async () => {
    const result = await runChecks(checkDoc([{ fassung: shape(bowtie), x: 9000, y: 30 }]), "p1");
    expect(result.findings.map((f) => f.kind)).toEqual(["invalid_contour"]);
  });

  it("reports a ring without area", async () => {
    const flat = { rings: [{ points: [[0, 0], [10, 0], [20, 0]] as [number, number][] }] };
    expect((await found(checkDoc([{ fassung: shape(flat), x: 50, y: 50 }]), "invalid_contour"))[0]?.data.reason).toBe("no_area");
  });
});
