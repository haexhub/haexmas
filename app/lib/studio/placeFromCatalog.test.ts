import { describe, expect, it } from "vitest";
import { catalogItem, color, layer, material, project, variant } from "~~/tests/helpers/builders";
import { setVariantColors } from "~/lib/catalog/variantColors";
import { emptyDoc, type Doc } from "~/lib/document/types";
import { planPlace } from "./placeFromCatalog";

const doc = (): Doc => {
  const d = emptyDoc();
  d.projects.p1 = project();
  d.layers.back = layer({ id: "back", position: 0 });
  d.layers.front = layer({ id: "front", position: 1 });
  d.catalogItems.i1 = catalogItem({ height: 30 });
  d.catalogVariants.v1 = variant();
  return d;
};

const base = { projectId: "p1", itemId: "i1", x: 100, y: 80 };

describe("planPlace", () => {
  it("places the only variant on the front layer with the middle of the part on the pointer", () => {
    expect(planPlace(doc(), base)).toEqual({
      kind: "place",
      command: { command: "part.place", args: { project: "p1", item: "i1", variant: "v1", layer: "front", place: { x: 100, y: 65 } } },
    });
  });

  it("uses the layer the user picked", () => {
    const plan = planPlace(doc(), { ...base, layerId: "back" });
    expect(plan.kind === "place" && (plan.command.args as { layer: string }).layer).toBe("back");
  });

  it("falls back to the front layer when the picked one is not in the project", () => {
    const plan = planPlace(doc(), { ...base, layerId: "elsewhere" });
    expect(plan.kind === "place" && (plan.command.args as { layer: string }).layer).toBe("front");
  });

  it("asks which variant when there are several, in their order, and places once one is named", () => {
    const d = doc();
    d.catalogVariants.v2 = variant({ id: "v2", position: 1, colorId: "c2" });
    const plan = planPlace(d, base);
    expect(plan.kind === "choose" && plan.choices.map((c) => c.variant.id)).toEqual(["v1", "v2"]);
    const placed = planPlace(d, { ...base, variantId: "v2" });
    expect(placed.kind === "place" && (placed.command.args as { variant: string }).variant).toBe("v2");
  });

  it("asks again for a variant that does not belong to the part", () => {
    expect(planPlace(doc(), { ...base, variantId: "nope" }).kind).toBe("choose");
  });

  it("refuses a part that is gone, has no variant, or a project without layers", () => {
    expect(planPlace(doc(), { ...base, itemId: "nope" })).toEqual({ kind: "refused", reason: "no_item" });
    const noVariant = doc();
    noVariant.catalogVariants = {};
    expect(planPlace(noVariant, base)).toEqual({ kind: "refused", reason: "no_variant" });
    const noLayer = doc();
    noLayer.layers = {};
    expect(planPlace(noLayer, base)).toEqual({ kind: "refused", reason: "no_layer" });
  });
});

describe("planPlace with colors (FR-004)", () => {
  const colored = (): Doc => {
    const d = doc();
    d.colors.natur = color({ id: "natur", name: "Natur" });
    d.colors.gruen = color({ id: "gruen", name: "Grün" });
    d.materials.m1 = material();
    setVariantColors(d, "v1", ["natur", "gruen"]);
    return d;
  };
  const ids = (plan: ReturnType<typeof planPlace>) => (plan.kind === "choose" ? plan.choices.map((c) => `${c.variant.id}:${c.color?.id}`) : []);

  it("asks which color when the only variant has several, and places once one is named", () => {
    const d = colored();
    expect(ids(planPlace(d, base))).toEqual(["v1:natur", "v1:gruen"]);
    const placed = planPlace(d, { ...base, variantId: "v1", colorId: "gruen" });
    expect(placed.kind === "place" && placed.command.args).toMatchObject({ variant: "v1", color: "gruen" });
  });

  it("asks only for the colors of the variant that was named", () => {
    const d = colored();
    d.catalogVariants.v2 = variant({ id: "v2", position: 1 });
    setVariantColors(d, "v2", ["natur"]);
    expect(ids(planPlace(d, base))).toEqual(["v1:natur", "v1:gruen", "v2:natur"]);
    expect(ids(planPlace(d, { ...base, variantId: "v1" }))).toEqual(["v1:natur", "v1:gruen"]);
    const only = planPlace(d, { ...base, variantId: "v2" });
    expect(only.kind === "place" && only.command.args).toMatchObject({ variant: "v2", color: "natur" });
  });

  it("places without a question when the part has one variant in one color, and says that color", () => {
    const d = colored();
    setVariantColors(d, "v1", ["gruen"]);
    expect(planPlace(d, base)).toMatchObject({ kind: "place", command: { args: { variant: "v1", color: "gruen" } } });
  });

  it("asks again for a color the variant does not offer", () => {
    expect(planPlace(colored(), { ...base, variantId: "v1", colorId: "rot" }).kind).toBe("choose");
  });
});

describe("planPlace for a catalog object", () => {
  /** Two 10 x 10 squares side by side around the anchor on two layers: layer offsets 0 and 1. */
  const withObject = (): Doc => {
    const d = doc();
    d.catalogItems.i1 = catalogItem({ height: 10 });
    d.catalogItems.o1 = catalogItem({ id: "o1", itemKind: "object", contour: null, width: 30, height: 10 });
    d.catalogObjectMembers.m1 = { id: "m1", objectId: "o1", itemId: "i1", variantId: "v1", dx: -10, dy: 0, rotation: 0, scaleX: 1, scaleY: 1, mirror: false, layerOffset: 0, depthOffset: 0, ownThickness: null, colorId: null };
    d.catalogObjectMembers.m2 = { ...d.catalogObjectMembers.m1, id: "m2", dx: 10, layerOffset: 1 };
    return d;
  };

  it("places it with its middle on the pointer, on the lowest layer where all members find one", () => {
    const plan = planPlace(withObject(), { ...base, itemId: "o1", layerId: "front" });
    expect(plan).toEqual({ kind: "place", command: { command: "object.place", args: { project: "p1", item: "o1", layer: "back", place: { x: 100, y: 75 } } } });
  });

  it("keeps the layer the user picked when it works", () => {
    const d = withObject();
    d.layers.third = layer({ id: "third", position: 2 });
    const plan = planPlace(d, { ...base, itemId: "o1", layerId: "back" });
    expect(plan.kind === "place" && (plan.command.args as { layer: string }).layer).toBe("back");
  });

  it("says when the project has too few layers", () => {
    const d = withObject();
    d.catalogObjectMembers.m2!.layerOffset = 3;
    expect(planPlace(d, { ...base, itemId: "o1" })).toEqual({ kind: "refused", reason: "too_few_layers" });
  });
});

