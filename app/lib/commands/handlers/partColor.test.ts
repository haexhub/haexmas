import { applyPatches } from "immer";
import { describe, expect, it } from "vitest";
import { catalogItem, color, layer, material, part, project, variant } from "~~/tests/helpers/builders";
import { runCommands } from "~~/tests/helpers/batch";
import { failure } from "~~/tests/helpers/failure";
import { rect } from "~~/tests/helpers/checkDoc";
import { setVariantColors } from "~/lib/catalog/variantColors";
import { emptyDoc, type Doc } from "~/lib/document/types";

/**
 * Choosing the color of a part (US2). Variant v1 can be had in Natur, Grün and Rot; v2 in Grün only;
 * v3 in Weiß only. Part `a` is a Grün part of v1 at x 100, y 50.
 */
const doc = (): Doc => {
  const d = emptyDoc();
  d.colors.natur = color({ id: "natur", name: "Natur" });
  d.colors.gruen = color({ id: "gruen", name: "Grün", value: "#2e6b3a" });
  d.colors.rot = color({ id: "rot", name: "Rot", value: "#aa2222" });
  d.colors.weiss = color({ id: "weiss", name: "Weiß", value: "#f5f5f0" });
  d.materials.m1 = material({ colorId: "natur" });
  d.catalogItems.i1 = catalogItem({ contour: rect(60, 20), width: 60, height: 20 });
  d.catalogItems.i2 = catalogItem({ id: "i2", name: "Stern", contour: rect(10, 10), width: 10, height: 10 });
  d.catalogVariants.v1 = variant();
  d.catalogVariants.v2 = variant({ id: "v2", position: 1 });
  d.catalogVariants.v3 = variant({ id: "v3", position: 0, itemId: "i2" });
  setVariantColors(d, "v1", ["natur", "gruen", "rot"]);
  setVariantColors(d, "v2", ["gruen"]);
  setVariantColors(d, "v3", ["weiss"]);
  d.projects.p1 = project();
  d.layers.l1 = layer({ thickness: 4 });
  d.parts.a = part({
    id: "a", catalogItemId: "i1", variantId: "v1", x: 100, y: 50,
    fassung: { contour: rect(60, 20), material: { id: "m1", name: "Birke", kind: "Sperrholz", thickness: 4 }, color: { id: "gruen", name: "Grün", value: "#2e6b3a", transparency: "opaque" }, size: { mode: "free" } },
  });
  return d;
};

const run = (command: string, args: Record<string, unknown>, d = doc()) => runCommands([{ command, args }], d);
const place = (args: Record<string, unknown>) => run("part.place", { project: "p1", item: "i1", variant: "v1", layer: "l1", place: { x: 10, y: 10 }, ...args });

describe("part.place with a color", () => {
  it("takes the first color of the variant without a choice", () => {
    expect(place({}).doc.parts.id1!.fassung.color).toMatchObject({ id: "natur", name: "Natur" });
  });

  it("takes the chosen color, which is one of the variant", () => {
    expect(place({ color: "rot" }).doc.parts.id1!.fassung.color).toMatchObject({ id: "rot", value: "#aa2222" });
  });

  it("refuses a color the variant is not offered in and names the ones it is", () => {
    const error = failure(() => place({ color: "weiss" }));
    expect(error.code).toBe("invalid_input");
    expect(error.path).toBe("commands[0].args.color");
    expect(error.validValues).toEqual(["natur", "gruen", "rot"]);
  });
});

describe("part.update with a color", () => {
  it("changes only the color: place, size and layer stay, and the part says nothing about the catalog (FR-006)", () => {
    const before = doc().parts.a!;
    const out = run("part.update", { id: "a", color: "rot" });
    const after = out.doc.parts.a!;
    expect(after.fassung.color).toMatchObject({ id: "rot" });
    for (const field of ["x", "y", "scaleX", "scaleY", "rotation", "layerId", "ownThickness", "variantId", "name"] as const) expect(after[field]).toEqual(before[field]);
    expect(after.fassung).toEqual({ ...before.fassung, color: { ...before.fassung.color, id: "rot", name: "Rot", value: "#aa2222" } });
  });

  it("is one step that undo takes back (SC-004)", () => {
    const d = doc();
    const out = run("part.update", { id: "a", color: "rot" }, d);
    expect(applyPatches(out.doc, out.inverse).parts.a!.fassung.color.id).toBe("gruen");
  });

  it("does not refresh the rest of the copy from the catalog", () => {
    const d = doc();
    d.catalogItems.i1!.revision = 3;
    d.materials.m1!.name = "Anders";
    const after = run("part.update", { id: "a", color: "rot" }, d).doc.parts.a!;
    expect(after.catalogRevision).toBe(1);
    expect(after.fassung.material.name).toBe("Birke");
  });

  it("refuses a color the variant is not offered in, and when the variant is gone from the catalog", () => {
    expect(failure(() => run("part.update", { id: "a", color: "weiss" })).validValues).toEqual(["natur", "gruen", "rot"]);
    const d = doc();
    d.catalogVariants = {};
    expect(failure(() => run("part.update", { id: "a", color: "rot" }, d)).path).toBe("commands[0].args.color");
  });

  it("with a new variant takes the color from that variant", () => {
    expect(run("part.update", { id: "a", variant: "v1", color: "natur" }).doc.parts.a!.fassung.color.id).toBe("natur");
    const error = failure(() => run("part.update", { id: "a", variant: "v2", color: "rot" }));
    expect(error.validValues).toEqual(["gruen"]);
  });

  it("with a new variant and no color keeps the color if the variant offers it, else takes its first", () => {
    expect(run("part.update", { id: "a", variant: "v2" }).doc.parts.a!.fassung.color.id).toBe("gruen");
    const d = doc();
    setVariantColors(d, "v2", ["rot", "natur"]);
    expect(run("part.update", { id: "a", variant: "v2" }, d).doc.parts.a!.fassung.color.id).toBe("rot");
  });
});

describe("part.replace and part.refresh", () => {
  it("replace takes the chosen color, else keeps the color if the variant offers it, else the first", () => {
    expect(run("part.replace", { id: "a", item: "i1", variant: "v1", color: "rot" }).doc.parts.a!.fassung.color.id).toBe("rot");
    expect(run("part.replace", { id: "a", item: "i1", variant: "v1" }).doc.parts.a!.fassung.color.id).toBe("gruen");
    expect(run("part.replace", { id: "a", item: "i2" }).doc.parts.a!.fassung.color.id).toBe("weiss");
    expect(failure(() => run("part.replace", { id: "a", item: "i2", color: "rot" })).validValues).toEqual(["weiss"]);
  });

  it("refresh keeps the color of the part while the variant offers it, else takes the first", () => {
    expect(run("part.refresh", { id: "a" }).doc.parts.a!.fassung.color.id).toBe("gruen");
    const d = doc();
    setVariantColors(d, "v1", ["rot", "natur"]);
    expect(run("part.refresh", { id: "a" }, d).doc.parts.a!.fassung.color.id).toBe("rot");
  });
});
