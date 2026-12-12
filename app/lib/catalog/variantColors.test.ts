import { describe, expect, it } from "vitest";
import { catalogItem, color, material, variant } from "~~/tests/helpers/builders";
import { failure } from "~~/tests/helpers/failure";
import { emptyDoc, type CatalogObjectMember, type Doc } from "~/lib/document/types";
import { addVariantColor, colorUsers, removeVariantColor, setVariantColors, variantColorRowId, variantColors } from "./variantColors";

const doc = (): Doc => {
  const d = emptyDoc();
  d.colors.c1 = color();
  d.colors.c2 = color({ id: "c2", name: "Grün", value: "#2e6b3a" });
  d.colors.c3 = color({ id: "c3", name: "Rot", value: "#aa2222" });
  d.materials.m1 = material({ colorId: "c1" });
  d.catalogItems.i1 = catalogItem();
  d.catalogVariants.v1 = variant();
  return d;
};

const member = (over: Partial<CatalogObjectMember>): CatalogObjectMember => ({
  id: "x1", objectId: "o1", itemId: "i1", variantId: "v1", dx: 0, dy: 0, rotation: 0, scaleX: 1, scaleY: 1, mirror: false,
  layerOffset: 0, depthOffset: 0, ownThickness: null, colorId: null, ...over,
});

const names = (d: Doc, v = "v1") => variantColors(d, d.catalogVariants[v]!).map((c) => c.id);

describe("variantColors", () => {
  it("falls back to the color of the variant, then to the one of its material", () => {
    const d = doc();
    expect(names(d)).toEqual(["c1"]);
    d.catalogVariants.v1!.colorId = "c2";
    expect(names(d)).toEqual(["c2"]);
    d.catalogVariants.v1!.colorId = "gone";
    expect(names(d)).toEqual(["c1"]);
    d.catalogVariants.v1!.materialId = null;
    expect(names(d)).toEqual([]);
  });

  it("orders rows by position, then by id, and skips colors that do not exist any more", () => {
    const d = doc();
    d.catalogVariantColors["v1:c3"] = { id: "v1:c3", variantId: "v1", colorId: "c3", position: 4 };
    d.catalogVariantColors["v1:c2"] = { id: "v1:c2", variantId: "v1", colorId: "c2", position: 4 };
    d.catalogVariantColors["v1:c1"] = { id: "v1:c1", variantId: "v1", colorId: "c1", position: 9 };
    d.catalogVariantColors["v1:gone"] = { id: "v1:gone", variantId: "v1", colorId: "gone", position: 0 };
    expect(names(d)).toEqual(["c2", "c3", "c1"]);
  });

  it("uses the color of the variant when every listed color is gone", () => {
    const d = doc();
    d.catalogVariantColors["v1:gone"] = { id: "v1:gone", variantId: "v1", colorId: "gone", position: 0 };
    d.catalogVariants.v1!.colorId = "c2";
    expect(names(d)).toEqual(["c2"]);
  });
});

describe("setVariantColors", () => {
  it("replaces the list, drops duplicates, keeps the order and mirrors the first color", () => {
    const d = doc();
    setVariantColors(d, "v1", ["c2", "c1", "c2"]);
    expect(names(d)).toEqual(["c2", "c1"]);
    expect(d.catalogVariants.v1!.colorId).toBe("c2");
    expect(Object.keys(d.catalogVariantColors).sort()).toEqual([variantColorRowId("v1", "c1"), variantColorRowId("v1", "c2")]);
    setVariantColors(d, "v1", ["c3"]);
    expect(names(d)).toEqual(["c3"]);
    expect(Object.keys(d.catalogVariantColors)).toEqual(["v1:c3"]);
  });

  it("leaves other variants alone and an empty list clears the mirror", () => {
    const d = doc();
    d.catalogVariants.v2 = variant({ id: "v2" });
    setVariantColors(d, "v2", ["c3"]);
    setVariantColors(d, "v1", ["c2"]);
    setVariantColors(d, "v1", []);
    expect(d.catalogVariants.v1!.colorId).toBeNull();
    expect(names(d, "v2")).toEqual(["c3"]);
  });
});

describe("addVariantColor", () => {
  it("appends after the largest position and does nothing for a color that is there", () => {
    const d = doc();
    setVariantColors(d, "v1", ["c1"]);
    d.catalogVariantColors["v1:c1"]!.position = 5;
    expect(addVariantColor(d, "v1", "c2")).toBe(true);
    expect(d.catalogVariantColors["v1:c2"]!.position).toBe(6);
    expect(addVariantColor(d, "v1", "c2")).toBe(false);
    expect(names(d)).toEqual(["c1", "c2"]);
  });

  it("keeps the old single color as the first entry of a variant from before the list", () => {
    const d = doc();
    d.catalogVariants.v1!.colorId = "c2";
    addVariantColor(d, "v1", "c3");
    expect(names(d)).toEqual(["c2", "c3"]);
    expect(d.catalogVariants.v1!.colorId).toBe("c2");
  });

  it("makes the color the first one and the mirror when the variant had none", () => {
    const d = doc();
    addVariantColor(d, "v1", "c3");
    expect(names(d)).toEqual(["c3"]);
    expect(d.catalogVariants.v1!.colorId).toBe("c3");
  });
});

describe("removeVariantColor", () => {
  it("removes a color and moves the mirror to the next one when the first goes", () => {
    const d = doc();
    setVariantColors(d, "v1", ["c1", "c2", "c3"]);
    removeVariantColor(d, "v1", "c1");
    expect(names(d)).toEqual(["c2", "c3"]);
    expect(d.catalogVariants.v1!.colorId).toBe("c2");
    removeVariantColor(d, "v1", "c3");
    expect(d.catalogVariants.v1!.colorId).toBe("c2");
  });

  it("removes the last color: the variant has none of its own, the mirror is empty", () => {
    const d = doc();
    setVariantColors(d, "v1", ["c2"]);
    removeVariantColor(d, "v1", "c2");
    expect(d.catalogVariants.v1!.colorId).toBeNull();
    expect(Object.keys(d.catalogVariantColors)).toEqual([]);
  });

  it("removes the color of a variant from before the list", () => {
    const d = doc();
    d.catalogVariants.v1!.colorId = "c2";
    removeVariantColor(d, "v1", "c2");
    expect(d.catalogVariants.v1!.colorId).toBeNull();
  });

  it("rejects a color the variant does not have and names the ones it has", () => {
    const d = doc();
    setVariantColors(d, "v1", ["c1"]);
    const error = failure(() => removeVariantColor(d, "v1", "c3"));
    expect(error.code).toBe("invalid_input");
    expect(error.path).toBe("args.color");
    expect(error.validValues).toEqual(["c1"]);
  });

  it("is refused while a catalog object holds the color for a part of the variant, and says which", () => {
    const d = doc();
    d.catalogItems.o1 = catalogItem({ id: "o1", itemKind: "object", name: "Krippe" });
    setVariantColors(d, "v1", ["c1", "c2"]);
    d.catalogObjectMembers.x1 = member({ colorId: "c2" });
    const error = failure(() => removeVariantColor(d, "v1", "c2"));
    expect(error.code).toBe("invalid_input");
    expect(error.message).toContain("Krippe");
    expect(names(d)).toEqual(["c1", "c2"]);
    removeVariantColor(d, "v1", "c1");
    expect(names(d)).toEqual(["c2"]);
  });

  it("counts a member without a color as holding the first color", () => {
    const d = doc();
    d.catalogItems.o1 = catalogItem({ id: "o1", itemKind: "object", name: "Krippe" });
    setVariantColors(d, "v1", ["c1", "c2"]);
    d.catalogObjectMembers.x1 = member({ colorId: null });
    expect(failure(() => removeVariantColor(d, "v1", "c1")).message).toContain("Krippe");
    removeVariantColor(d, "v1", "c2");
    expect(names(d)).toEqual(["c1"]);
  });

  it("ignores members of other variants", () => {
    const d = doc();
    d.catalogVariants.v2 = variant({ id: "v2" });
    d.catalogItems.o1 = catalogItem({ id: "o1", itemKind: "object", name: "Krippe" });
    setVariantColors(d, "v1", ["c1", "c2"]);
    d.catalogObjectMembers.x1 = member({ variantId: "v2", colorId: "c2" });
    removeVariantColor(d, "v1", "c2");
    expect(names(d)).toEqual(["c1"]);
  });
});

describe("colorUsers", () => {
  it("finds the items that offer a color, also through the color of the material", () => {
    const d = doc();
    d.catalogItems.i2 = catalogItem({ id: "i2", name: "Stern" });
    d.catalogVariants.v2 = variant({ id: "v2", itemId: "i2" });
    setVariantColors(d, "v2", ["c3"]);
    expect(colorUsers(d, "c1").map((i) => i.id)).toEqual(["i1"]);
    expect(colorUsers(d, "c3").map((i) => i.id)).toEqual(["i2"]);
    expect(colorUsers(d, "c2")).toEqual([]);
  });
});
