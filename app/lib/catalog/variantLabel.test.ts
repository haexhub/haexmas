import { describe, expect, it } from "vitest";
import { color, material, variant } from "~~/tests/helpers/builders";
import { emptyDoc } from "~/lib/document/types";
import { setVariantColors } from "./variantColors";
import { variantLabel, variantOptionLabel } from "./variantLabel";

const count = (n: number) => `${n} Farben`;

describe("variantLabel", () => {
  const doc = () => {
    const d = emptyDoc();
    d.colors.c1 = color();
    d.colors.c2 = color({ id: "c2", name: "Grün" });
    d.materials.m1 = material();
    d.catalogVariants.v1 = variant();
    return d;
  };

  it("names only the material for one color, and adds the number for several", () => {
    const d = doc();
    expect(variantLabel(d, d.catalogVariants.v1!, count)).toBe("Birkensperrholz");
    setVariantColors(d, "v1", ["c1", "c2"]);
    expect(variantLabel(d, d.catalogVariants.v1!, count)).toBe("Birkensperrholz · 2 Farben");
  });

  it("falls back to the id of a variant without a material", () => {
    const d = doc();
    d.catalogVariants.v1!.materialId = null;
    expect(variantLabel(d, d.catalogVariants.v1!, count)).toBe("v1");
  });
});

describe("variantOptionLabel", () => {
  const doc = () => {
    const d = emptyDoc();
    for (const [id, name] of [["c1", "Natur"], ["c2", "Grün"], ["c3", "Rot"], ["c4", "Blau"], ["c5", "Gold"]] as const) d.colors[id] = color({ id, name });
    d.materials.m1 = material();
    d.catalogVariants.v1 = variant();
    return d;
  };

  it("names number, material, colors and the kind of size", () => {
    const d = doc();
    setVariantColors(d, "v1", ["c1", "c2"]);
    expect(variantOptionLabel(d, d.catalogVariants.v1!, 0, "Frei")).toBe("1 · Birkensperrholz · Natur, Grün · Frei");
  });

  it("shows the first three colors and counts the rest", () => {
    const d = doc();
    setVariantColors(d, "v1", ["c1", "c2", "c3", "c4", "c5"]);
    expect(variantOptionLabel(d, d.catalogVariants.v1!, 4, "Feste Größen")).toBe("5 · Birkensperrholz · Natur, Grün, Rot +2 · Feste Größen");
  });

  it("leaves out what is missing: no material, no color, no size text", () => {
    const d = doc();
    d.catalogVariants.v1!.materialId = null;
    expect(variantOptionLabel(d, d.catalogVariants.v1!, 1, "")).toBe("2");
  });
});
