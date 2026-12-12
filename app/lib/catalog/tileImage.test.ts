import { describe, expect, it } from "vitest";
import { catalogItem, color, material, variant } from "~~/tests/helpers/builders";
import { makePreview } from "./preview";
import { emptyDoc, type Doc } from "~/lib/document/types";
import { tileImage } from "./tileImage";

const preview = makePreview({ rings: [{ points: [[0, 0], [30, 0], [30, 10], [0, 10]] }] });
const decode = (url: string) => decodeURIComponent(url.slice("data:image/svg+xml,".length));

const doc = (): Doc => {
  const d = emptyDoc();
  d.colors.c1 = color({ id: "c1", value: "#d9b27c", texture: "wood-light" });
  d.colors.c2 = color({ id: "c2", name: "Grün", value: "#2e6b3a" });
  d.materials.m1 = material({ colorId: "c2" });
  d.catalogItems.i1 = catalogItem({ id: "i1", preview });
  d.catalogVariants.v2 = variant({ id: "v2", itemId: "i1", position: 1, colorId: "c2" });
  d.catalogVariants.v1 = variant({ id: "v1", itemId: "i1", position: 0, colorId: "c1" });
  return d;
};

describe("tileImage", () => {
  it("shows the first color with its texture of the first variant, whatever the order of the rows", () => {
    const svg = decode(tileImage(doc(), "i1")!);
    expect(svg).toContain('fill="url(#tile-texture)"');
    expect(svg).toContain('fill="#d9b27c"');
  });

  it("shows a plain color without a texture and takes the color of the material for a variant without color", () => {
    const d = doc();
    d.catalogVariants.v1!.colorId = null;
    d.catalogVariants.v1!.materialId = "m1";
    const svg = decode(tileImage(d, "i1")!);
    expect(svg).toContain('fill="#2e6b3a"');
    expect(svg).not.toContain("<pattern");
  });

  it("has no picture without a preview, a variant, a color, or for an object, so the silhouette is drawn", () => {
    const d = doc();
    expect(tileImage(d, "nope")).toBeNull();
    d.catalogItems.i1!.preview = "";
    expect(tileImage(d, "i1")).toBeNull();
    const noVariant = doc();
    noVariant.catalogVariants = {};
    expect(tileImage(noVariant, "i1")).toBeNull();
    const noColor = doc();
    noColor.catalogVariants.v1!.colorId = null;
    noColor.catalogVariants.v1!.materialId = null;
    noColor.catalogVariants.v2!.position = 5;
    expect(tileImage(noColor, "i1")).toBeNull();
    const object = doc();
    object.catalogItems.i1!.itemKind = "object";
    expect(tileImage(object, "i1")).toBeNull();
  });
});
