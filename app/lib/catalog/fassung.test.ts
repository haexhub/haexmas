import { describe, expect, it } from "vitest";
import { catalogItem, color, material, part, variant } from "~~/tests/helpers/builders";
import { failure } from "~~/tests/helpers/failure";
import { emptyDoc, type Doc } from "~/lib/document/types";
import { catalogState, makeFassung } from "./fassung";
import { setVariantColors } from "./variantColors";

const doc = (): Doc => {
  const d = emptyDoc();
  d.colors.c1 = color();
  d.colors.c2 = color({ id: "c2", name: "Grün", value: "#2e6b3a", transparency: "translucent" });
  d.materials.m1 = material({ sheetWidth: 600, sheetHeight: 300, minWeb: 2 });
  d.catalogItems.i1 = catalogItem();
  d.catalogVariants.v1 = variant({ sizeMinW: 20, sizeMinH: 20, sizeMaxW: 300, sizeMaxH: 300 });
  return d;
};

describe("makeFassung", () => {
  it("copies contour, material, color and size of the variant, without price or sources", () => {
    const d = doc();
    const fassung = makeFassung(d, d.catalogItems.i1!, d.catalogVariants.v1!);
    expect(fassung).toEqual({
      contour: d.catalogItems.i1!.contour,
      material: { id: "m1", name: "Birkensperrholz", kind: "Sperrholz", thickness: 4, sheet: { width: 600, height: 300 }, minWeb: 2 },
      color: { id: "c1", name: "Natur", value: "#d9b27c", transparency: "opaque" },
      size: { mode: "free", min: { w: 20, h: 20 }, max: { w: 300, h: 300 } },
    });
    expect(JSON.stringify(fassung)).not.toMatch(/price|source|url/i);
  });

  it("is a deep copy: later changes in the catalog do not reach it", () => {
    const d = doc();
    const fassung = makeFassung(d, d.catalogItems.i1!, d.catalogVariants.v1!);
    d.catalogItems.i1!.contour!.rings[0]!.points[0]![0] = 99;
    d.materials.m1!.name = "Anders";
    expect(fassung.contour.rings[0]!.points[0]![0]).toBe(0);
    expect(fassung.material.name).toBe("Birkensperrholz");
  });

  it("uses the color of the variant when it has its own, and the fixed sizes of a fixed variant", () => {
    const d = doc();
    d.catalogVariants.v1 = variant({ colorId: "c2", sizeMode: "fixed", sizes: [[50, 80], [100, 160]] });
    const fassung = makeFassung(d, d.catalogItems.i1!, d.catalogVariants.v1!);
    expect(fassung.color).toMatchObject({ id: "c2", transparency: "translucent" });
    expect(fassung.size).toEqual({ mode: "fixed", sizes: [[50, 80], [100, 160]] });
  });

  it("takes the first color of the list without a choice, and the chosen one with it", () => {
    const d = doc();
    setVariantColors(d, "v1", ["c2", "c1"]);
    expect(makeFassung(d, d.catalogItems.i1!, d.catalogVariants.v1!).color.id).toBe("c2");
    expect(makeFassung(d, d.catalogItems.i1!, d.catalogVariants.v1!, "c1").color.id).toBe("c1");
  });

  it("refuses a color the variant is not offered in and lists the ones it is", () => {
    const d = doc();
    d.colors.c3 = color({ id: "c3", name: "Rot" });
    setVariantColors(d, "v1", ["c1", "c2"]);
    const error = failure(() => makeFassung(d, d.catalogItems.i1!, d.catalogVariants.v1!, "c3"));
    expect(error.code).toBe("invalid_input");
    expect(error.path).toBe("args.color");
    expect(error.validValues).toEqual(["c1", "c2"]);
  });

  it("takes the color of the material for a variant without colors, with or without a choice", () => {
    const d = doc();
    expect(makeFassung(d, d.catalogItems.i1!, d.catalogVariants.v1!).color.id).toBe("c1");
    expect(makeFassung(d, d.catalogItems.i1!, d.catalogVariants.v1!, "c1").color.id).toBe("c1");
    expect(failure(() => makeFassung(d, d.catalogItems.i1!, d.catalogVariants.v1!, "c2")).path).toBe("args.color");
  });

  it("copies the texture of the color when it has one", () => {
    const d = doc();
    d.colors.c1!.texture = "wood-light";
    expect(makeFassung(d, d.catalogItems.i1!, d.catalogVariants.v1!).color.texture).toBe("wood-light");
  });

  it("leaves out sheet and web width when the material has none", () => {
    const d = doc();
    d.materials.m1 = material();
    const fassung = makeFassung(d, d.catalogItems.i1!, d.catalogVariants.v1!);
    expect(fassung.material).toEqual({ id: "m1", name: "Birkensperrholz", kind: "Sperrholz", thickness: 4 });
  });

  it("explains why a variant without material, a missing color or an object cannot be copied", () => {
    const d = doc();
    expect(failure(() => makeFassung(d, d.catalogItems.i1!, variant({ materialId: null }))).message).toContain("no material");
    d.colors = {};
    expect(failure(() => makeFassung(d, d.catalogItems.i1!, d.catalogVariants.v1!)).message).toContain("color");
    expect(failure(() => makeFassung(doc(), catalogItem({ itemKind: "object", contour: null }), variant())).code).toBe("invalid_input");
  });
});

describe("catalogState", () => {
  it("is current at the same revision, newer after a change, deleted without the item", () => {
    const d = doc();
    expect(catalogState(d, part({ catalogItemId: "i1", catalogRevision: 1 }))).toBe("current");
    d.catalogItems.i1!.revision = 2;
    expect(catalogState(d, part({ catalogItemId: "i1", catalogRevision: 1 }))).toBe("newer");
    expect(catalogState(d, part({ catalogItemId: "i1", catalogRevision: 2 }))).toBe("current");
    expect(catalogState(d, part({ catalogItemId: "gone" }))).toBe("deleted");
  });
});
