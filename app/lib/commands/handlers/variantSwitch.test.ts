import { describe, expect, it } from "vitest";
import { catalogItem, color, layer, material, part, project, variant } from "~~/tests/helpers/builders";
import { runCommands, user } from "~~/tests/helpers/batch";
import { failure } from "~~/tests/helpers/failure";
import { emptyDoc, type Doc } from "~/lib/document/types";
import { rect } from "~~/tests/helpers/checkDoc";

/** A 60 x 20 mm part of plywood (variant v1); the catalog part also has an acrylic variant (v2, clear, sheet 50 x 50 mm) and a bigger-sheet one (v3, 100 x 100). */
const doc = (): Doc => {
  const d = emptyDoc();
  d.colors.c1 = color();
  d.colors.c2 = color({ id: "c2", name: "Klar", value: "#cfe8f3", transparency: "clear" });
  d.materials.m1 = material();
  d.materials.m2 = material({ id: "m2", name: "Acryl", kind: "Acryl", colorId: "c2", defaultThickness: 3, sheetWidth: 50, sheetHeight: 50 });
  d.materials.m3 = material({ id: "m3", name: "Pappe", kind: "Pappe", defaultThickness: 2, sheetWidth: 100, sheetHeight: 100 });
  d.catalogItems.i1 = catalogItem({ contour: rect(60, 20), width: 60, height: 20 });
  d.catalogVariants.v1 = variant();
  d.catalogVariants.v2 = variant({ id: "v2", position: 1, materialId: "m2" });
  d.catalogVariants.v3 = variant({ id: "v3", position: 2, materialId: "m3" });
  d.projects.p1 = project();
  d.layers.l1 = layer({ thickness: 4 });
  d.parts.a = part({ id: "a", catalogItemId: "i1", variantId: "v1", x: 100, y: 50, fassung: { contour: rect(60, 20), material: { id: "m1", name: "Birke", kind: "Sperrholz", thickness: 4 }, color: { id: "c1", name: "Natur", value: "#d9b27c", transparency: "opaque" }, size: { mode: "free" } } });
  return d;
};

const run = (command: string, args: Record<string, unknown>, d = doc()) => runCommands([{ command, args }], d, user);

describe("switching the variant of a part (FR-025, edge case 'Ausführung wechseln')", () => {
  it("takes material, color and transparency of the new variant and keeps the thickness of the layer", () => {
    const out = run("part.update", { id: "a", variant: "v2" });
    const p = out.doc.parts.a!;
    expect(p.fassung.material).toMatchObject({ id: "m2", name: "Acryl", kind: "Acryl" });
    expect(p.fassung.color).toMatchObject({ id: "c2", transparency: "clear" });
    expect(p.ownThickness).toBeNull();
  });

  it("keeps the own thickness of a part that has one", () => {
    const d = doc();
    d.parts.a!.ownThickness = 2;
    expect(run("part.update", { id: "a", variant: "v2" }, d).doc.parts.a!.ownThickness).toBe(2);
  });

  it("says that the part does not fit on the sheet of the new material, and saves it all the same", () => {
    const out = run("part.update", { id: "a", variant: "v2" });
    expect(out.results[0]!.summary).toContain("does not fit on a sheet of Acryl (50 x 50 mm)");
    expect(out.doc.parts.a!.variantId).toBe("v2");
  });

  it("says nothing when it fits, or when the material has no sheet", () => {
    expect(run("part.update", { id: "a", variant: "v3" }).results[0]!.summary).not.toContain("sheet");
    expect(run("part.update", { id: "a", variant: "v1" }).results[0]!.summary).not.toContain("sheet");
  });

  it("measures the part with the size set in the same command", () => {
    const out = run("part.update", { id: "a", variant: "v2", size: { width: 40, height: 10 } });
    expect(out.results[0]!.summary).not.toContain("sheet");
  });

  it("offers to create the variant when the catalog part does not have the one wanted, and names the valid ones", () => {
    const error = failure(() => run("part.update", { id: "a", variant: "wanted" }));
    expect(error.message).toContain("variant.create");
    expect(error.message).toContain('item "i1"');
    expect(error.validValues).toEqual(["v1", "v2", "v3"]);
  });

  it("the part.replace note names the sheet too", () => {
    const d = doc();
    d.catalogItems.i2 = catalogItem({ id: "i2", name: "Breit", contour: rect(60, 20), width: 60, height: 20 });
    d.catalogVariants.w1 = variant({ id: "w1", itemId: "i2", materialId: "m2" });
    expect(run("part.replace", { id: "a", item: "i2" }, d).results[0]!.summary).toContain("does not fit on a sheet of Acryl");
  });
});
