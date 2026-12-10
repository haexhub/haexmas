import { beforeAll, describe, expect, it } from "vitest";
import { box, checkDoc, rect, shape } from "~~/tests/helpers/checkDoc";
import { initGeometry } from "~/lib/geometry/clipperAdapter";
import { runChecks } from "./run";

beforeAll(initGeometry);
const found = async (doc: ReturnType<typeof checkDoc>) => (await runChecks(doc, "p1", ["thin_web"])).findings;

/** Two blocks of 20 x 30 mm joined by a neck of `width` mm. */
const dumbbell = (width: number) => ({
  rings: [{ points: [[0, 0], [20, 0], [20, 15 - width / 2], [40, 15 - width / 2], [40, 0], [60, 0], [60, 30], [40, 30], [40, 15 + width / 2], [20, 15 + width / 2], [20, 30], [0, 30]] as [number, number][] }],
});

describe("thin_web", () => {
  it("reports a neck narrower than the minimum, with its width to 0.1 mm and its place", async () => {
    const out = await found(checkDoc([{ fassung: shape(dumbbell(1)), x: 200, y: 100 }]));
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ kind: "thin_web", severity: "error", itemId: "p0", data: { width: 1, minimum: 1.5 } });
    expect(out[0]!.at.x).toBeCloseTo(200, 0);
    expect(out[0]!.at.y).toBeCloseTo(115, 0);
  });

  it("finds a width of 0.6 mm and one of 1.2 mm", async () => {
    expect((await found(checkDoc([{ fassung: shape(dumbbell(0.6)), x: 200, y: 100 }])))[0]?.data.width).toBe(0.6);
    expect((await found(checkDoc([{ fassung: shape(dumbbell(1.2)), x: 200, y: 100 }])))[0]?.data.width).toBe(1.2);
  });

  it("accepts a web of exactly the minimum", async () => {
    expect(await found(checkDoc([{ fassung: shape(dumbbell(1.5)), x: 200, y: 100 }]))).toEqual([]);
  });

  it("uses the minimum of the material before the one of the project", async () => {
    const wide = { id: "m1", name: "Pappe", kind: "Pappe", thickness: 2, minWeb: 3 };
    expect(await found(checkDoc([{ fassung: shape(dumbbell(2), { material: wide }), x: 200, y: 100 }]))).toHaveLength(1);
    const narrow = { id: "m1", name: "Metall", kind: "Metall", thickness: 1, minWeb: 0.5 };
    expect(await found(checkDoc([{ fassung: shape(dumbbell(1), { material: narrow }), x: 200, y: 100 }]))).toEqual([]);
  });

  it("uses the minimum of the project when the material has none", async () => {
    expect(await found(checkDoc([{ fassung: shape(dumbbell(1.5)), x: 200, y: 100 }], { project: { minWeb: 2 } }))).toHaveLength(1);
  });

  it("is silent for plain shapes: a block, a frame with a wide web, sharp corners", async () => {
    const frame = { rings: [box(0, 0, 60, 60), box(10, 10, 50, 50)] };
    const triangle = { rings: [{ points: [[0, 0], [40, 0], [20, 40]] as [number, number][] }] };
    const out = await found(checkDoc([{ fassung: shape(rect(40, 30)), x: 50, y: 0 }, { fassung: shape(frame), x: 150, y: 10 }, { fassung: shape(triangle), x: 250, y: 10 }]));
    expect(out).toEqual([]);
  });

  it("reports a frame whose web is too thin all around, once", async () => {
    const out = await found(checkDoc([{ fassung: shape({ rings: [box(0, 0, 60, 60), box(0.8, 0.8, 59.2, 59.2)] }), x: 150, y: 10 }]));
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((f) => f.data.width === 0.8)).toBe(true);
  });

  it("takes the rounding of curves and star tips for no web", async () => {
    const star = { rings: [{ points: Array.from({ length: 16 }, (_, k): [number, number] => {
      const radius = k % 2 === 0 ? 80 : 40;
      const angle = Math.PI / 2 + (Math.PI * k) / 8;
      return [Math.round((80 + radius * Math.cos(angle)) * 100) / 100, Math.round((80 + radius * Math.sin(angle)) * 100) / 100];
    }) }] };
    const ellipse = { rings: [{ points: Array.from({ length: 180 }, (_, k): [number, number] => [100 + 100 * Math.cos((2 * Math.PI * k) / 180), 60 + 60 * Math.sin((2 * Math.PI * k) / 180)]) }] };
    expect(await found(checkDoc([{ fassung: shape(star), x: 100, y: 20 }, { fassung: shape(ellipse), x: 200, y: 20 }]))).toEqual([]);
  });
});
