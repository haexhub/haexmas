import { describe, expect, it } from "vitest";
import { catalogItem, color, material, source, variant } from "~~/tests/helpers/builders";
import { emptyDoc, type Doc } from "~/lib/document/types";
import { filterChoices, filterVariants, isFiltering, noFilter } from "./variantFilter";

/** v1 birch, natural and white, free, shop Bastel; v2 acrylic, green, fixed, shop bastel; v3 birch, no color of its own, free, no shop. */
const doc = (): Doc => {
  const d = emptyDoc();
  d.colors.natur = color({ id: "natur", name: "Natur" });
  d.colors.weiss = color({ id: "weiss", name: "Weiß", value: "#f5f5f0" });
  d.colors.gruen = color({ id: "gruen", name: "Grün", value: "#2e6b3a" });
  d.materials.birke = material({ id: "birke", name: "Birke", colorId: "natur" });
  d.materials.acryl = material({ id: "acryl", name: "Acryl", colorId: "gruen" });
  d.catalogItems.i1 = catalogItem({ id: "i1" });
  d.catalogVariants.v1 = variant({ id: "v1", position: 0, materialId: "birke", colorId: "natur" });
  d.catalogVariants.v2 = variant({ id: "v2", position: 1, materialId: "acryl", colorId: "gruen", sizeMode: "fixed", sizes: [[50, 80]] });
  d.catalogVariants.v3 = variant({ id: "v3", position: 2, materialId: "birke", colorId: null });
  d.catalogVariantColors["v1:natur"] = { id: "v1:natur", variantId: "v1", colorId: "natur", position: 0 };
  d.catalogVariantColors["v1:weiss"] = { id: "v1:weiss", variantId: "v1", colorId: "weiss", position: 1 };
  d.variantSources.s1 = source({ id: "s1", variantId: "v1", name: "Bastel" });
  d.variantSources.s2 = source({ id: "s2", variantId: "v2", name: " bastel " });
  d.variantSources.s3 = source({ id: "s3", variantId: "v2", name: null });
  return d;
};
const all = (d: Doc) => Object.values(d.catalogVariants);
const ids = (d: Doc, f: Partial<ReturnType<typeof noFilter>>) => filterVariants(d, all(d), { ...noFilter(), ...f }).map((v) => v.id);

describe("filterVariants", () => {
  it("keeps everything without a limit", () => {
    expect(ids(doc(), {})).toEqual(["v1", "v2", "v3"]);
    expect(isFiltering(noFilter())).toBe(false);
  });

  it("filters by material, size kind and shop, ignoring case and spaces in the shop", () => {
    expect(ids(doc(), { material: "birke" })).toEqual(["v1", "v3"]);
    expect(ids(doc(), { size: "fixed" })).toEqual(["v2"]);
    expect(ids(doc(), { size: "free" })).toEqual(["v1", "v3"]);
    expect(ids(doc(), { shop: "BASTEL" })).toEqual(["v1", "v2"]);
  });

  it("finds a variant by any of its colors, also the color of its material", () => {
    expect(ids(doc(), { color: "weiss" })).toEqual(["v1"]);
    expect(ids(doc(), { color: "natur" })).toEqual(["v1", "v3"]);
    expect(ids(doc(), { color: "gruen" })).toEqual(["v2"]);
  });

  it("needs all limits together and may end up with none", () => {
    expect(ids(doc(), { material: "birke", color: "natur", shop: "bastel" })).toEqual(["v1"]);
    expect(ids(doc(), { material: "acryl", size: "free" })).toEqual([]);
    expect(isFiltering({ ...noFilter(), size: "free" })).toBe(true);
  });
});

describe("filterChoices", () => {
  it("offers only what the variants have, sorted by name, each shop once", () => {
    expect(filterChoices(doc(), all(doc()))).toEqual({
      materials: [{ id: "acryl", name: "Acryl" }, { id: "birke", name: "Birke" }],
      colors: [{ id: "gruen", name: "Grün" }, { id: "natur", name: "Natur" }, { id: "weiss", name: "Weiß" }],
      shops: ["Bastel"],
    });
  });

  it("is empty for no variants", () => {
    expect(filterChoices(doc(), [])).toEqual({ materials: [], colors: [], shops: [] });
  });
});
