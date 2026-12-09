import { describe, expect, it } from "vitest";
import { catalogItem, layer, project, variant } from "~~/tests/helpers/builders";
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
    expect(plan.kind === "choose" && plan.variants.map((v) => v.id)).toEqual(["v1", "v2"]);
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
