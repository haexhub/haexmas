import { beforeAll, describe, expect, it } from "vitest";
import { checkDoc, rect, shape } from "~~/tests/helpers/checkDoc";
import { material } from "~~/tests/helpers/builders";
import { initGeometry } from "~/lib/geometry/clipperAdapter";
import { runChecks } from "./run";

beforeAll(initGeometry);
const sheet = (width: number, height: number) => material({ id: "m1" }) && { id: "m1", name: "Acryl", kind: "Acryl", thickness: 3, sheet: { width, height } };
const found = async (doc: ReturnType<typeof checkDoc>) => (await runChecks(doc, "p1", ["sheet_format"])).findings;

describe("sheet_format", () => {
  it("reports a part larger than the sheet, with its size and the sheet", async () => {
    const out = await found(checkDoc([{ fassung: shape(rect(120, 20), { material: sheet(100, 100) }), x: 150, y: 100 }]));
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ kind: "sheet_format", severity: "error", data: { width: 120, height: 20, sheetWidth: 100, sheetHeight: 100 } });
  });

  it("accepts a part that fits only when turned by 90 degrees", async () => {
    expect(await found(checkDoc([{ fassung: shape(rect(180, 40), { material: sheet(60, 200) }), x: 150, y: 20 }]))).toEqual([]);
  });

  it("measures the part as cut, whatever its rotation in the design", async () => {
    expect(await found(checkDoc([{ fassung: shape(rect(90, 20), { material: sheet(100, 100) }), x: 150, y: 100, rotation: 45 }]))).toEqual([]);
  });

  it("uses the scale", async () => {
    expect(await found(checkDoc([{ fassung: shape(rect(60, 10), { material: sheet(100, 100) }), scaleX: 2, scaleY: 2, x: 150, y: 20 }]))).toHaveLength(1);
  });

  it("checks nothing for a material without a sheet", async () => {
    expect(await found(checkDoc([{ fassung: shape(rect(900, 20)), x: 150, y: 0 }]))).toEqual([]);
  });
});
