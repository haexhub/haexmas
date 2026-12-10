import { describe, expect, it } from "vitest";
import { color, material, variant } from "~~/tests/helpers/builders";
import { emptyDoc } from "~/lib/document/types";
import { setVariantColors } from "./variantColors";
import { variantLabel } from "./variantLabel";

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
