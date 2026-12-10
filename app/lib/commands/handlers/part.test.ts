import { describe, expect, it } from "vitest";
import { catalogItem, color, layer, material, project, source, variant } from "~~/tests/helpers/builders";
import { agent, runCommands } from "~~/tests/helpers/batch";
import { failure } from "~~/tests/helpers/failure";
import { addTags, cleanTags } from "~/lib/catalog/tags";
import { emptyDoc, type Doc } from "~/lib/document/types";

/** A catalog with one 10 x 10 part (item i1, variant v1) and a project with one layer. */
const doc = (): Doc => {
  const d = emptyDoc();
  d.colors.c1 = color();
  d.materials.m1 = material({ minWeb: 2 });
  d.catalogItems.i1 = catalogItem();
  addTags(d, "i1", cleanTags(["Baum", "Tanne"]));
  d.catalogVariants.v1 = variant();
  d.variantSources.s1 = source({ priceMinor: 120, currency: "EUR" });
  d.projects.p1 = project();
  d.layers.l1 = layer();
  d.layers.l2 = layer({ id: "l2", position: 1, thickness: 3 });
  return d;
};

const place = (args: Record<string, unknown>, d = doc(), actor?: typeof agent) =>
  runCommands([{ command: "part.place", args: { project: "p1", item: "i1", layer: "l1", place: { x: 100, y: 50 }, ...args } }], d, actor);

describe("part.place", () => {
  it("places the only variant with a fassung copy, tags, revision and the anchor on the position", () => {
    const out = place({});
    const placed = out.doc.parts.id1!;
    expect(placed).toMatchObject({
      projectId: "p1",
      objectId: null,
      layerId: "l1",
      catalogItemId: "i1",
      variantId: "v1",
      catalogRevision: 1,
      name: "Tanne",
      tags: ["Baum", "Tanne"],
      x: 100,
      y: 50,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      anchorX: 0.5,
      anchorY: 0,
      visible: true,
      locked: false,
      mirror: false,
    });
    expect(placed.fassung.material).toMatchObject({ id: "m1", thickness: 4, minWeb: 2 });
    expect(placed.fassung.color.value).toBe("#d9b27c");
    expect(JSON.stringify(placed.fassung)).not.toMatch(/price|source/i);
    expect(placed.pose.position).toEqual([100, 50, 0]);
  });

  it("derives the pose z from the layer", () => {
    expect(place({ layer: "l2" }).doc.parts.id1!.pose.position[2]).toBe(4);
  });

  it("scales by factor or to a size in mm, not both", () => {
    expect(place({ scale: 2 }).doc.parts.id1).toMatchObject({ scaleX: 2, scaleY: 2 });
    expect(place({ size: { width: 30, height: 20 } }).doc.parts.id1).toMatchObject({ scaleX: 3, scaleY: 2 });
    expect(failure(() => place({ scale: 2, size: { width: 1, height: 1 } })).code).toBe("invalid_input");
    expect(failure(() => place({ scale: 0 })).path).toBe("commands[0].args.scale");
  });

  it("starts a fixed-size variant at its first offered size", () => {
    const d = doc();
    d.catalogVariants.v1 = variant({ sizeMode: "fixed", sizes: [[50, 80], [100, 160]] });
    expect(place({}, d).doc.parts.id1).toMatchObject({ scaleX: 5, scaleY: 8 });
  });

  it("accepts a size the fixed-size variant does not offer; run_checks reports it (FR-026)", () => {
    const d = doc();
    d.catalogVariants.v1 = variant({ sizeMode: "fixed", sizes: [[50, 80], [100, 160]] });
    expect(place({ size: { width: 80, height: 128 } }, d).doc.parts.id1).toMatchObject({ scaleX: 8, scaleY: 12.8 });
  });

  it("takes rotation and name", () => {
    expect(place({ rotation: 30, name: " Baum links " }).doc.parts.id1).toMatchObject({ rotation: 30, name: "Baum links" });
  });

  it("refuses a part without variant and says what to do first", () => {
    const d = doc();
    d.catalogVariants = {};
    const error = failure(() => place({}, d));
    expect(error.code).toBe("invalid_input");
    expect(error.message).toContain("no variant yet");
    expect(error.message).toContain("variant.create");
  });

  it("needs a variant when there are several, and names the ids", () => {
    const d = doc();
    d.catalogVariants.v2 = variant({ id: "v2", position: 1 });
    const error = failure(() => place({}, d));
    expect(error.path).toBe("commands[0].args.variant");
    expect(error.validValues).toEqual(["v1", "v2"]);
    expect(place({ variant: "v2" }, d).doc.parts.id1!.variantId).toBe("v2");
    expect(failure(() => place({ variant: "v9" }, d)).validValues).toEqual(["v1", "v2"]);
  });

  it("refuses a variant without material and a layer of another project", () => {
    const d = doc();
    d.catalogVariants.v1 = variant({ materialId: null });
    expect(failure(() => place({}, d)).message).toContain("no material");
    const other = doc();
    other.layers.alien = layer({ id: "alien", projectId: "p2" });
    expect(failure(() => place({ layer: "alien" }, other)).path).toBe("commands[0].args.layer");
    expect(failure(() => place({ layer: "nope" })).code).toBe("not_found");
    expect(failure(() => place({ project: "nope" })).code).toBe("not_found");
    expect(failure(() => place({ item: "nope" })).code).toBe("not_found");
  });

  it("an agent's part carries agent and brief in its origin; the catalog origin is kept", () => {
    const d = doc();
    d.catalogItems.i1 = catalogItem({ originKind: "import", originSource: "https://example.org", originAuthor: "Anna", originLicense: "CC0" });
    expect(place({}, d).doc.parts.id1!.origin).toEqual({ kind: "import", source: "https://example.org", author: "Anna", license: "CC0" });
    expect(place({}, d, agent).doc.parts.id1!.origin).toMatchObject({ kind: "agent", agent: "Claude", brief: "Test", source: "https://example.org" });
  });
});

describe("a catalog change does not reach the project (FR-025)", () => {
  it("keeps the placed part as it was, shows 'newer' only after refreshing", () => {
    const out = runCommands(
      [
        { command: "part.place", args: { project: "p1", item: "i1", layer: "l1", place: { x: 1, y: 1 }, scale: 2 } },
        { command: "catalog.update_part", args: { id: "i1", shape: { kind: "rect", width: 50, height: 50 } } },
      ],
      doc(),
    );
    expect(out.doc.catalogItems.i1!.revision).toBe(2);
    expect(out.doc.parts.id1!.catalogRevision).toBe(1);
    expect(out.doc.parts.id1!.fassung.contour.rings[0]!.points[1]).toEqual([10, 0]);
  });
});

describe("part.refresh", () => {
  const placedAndChanged = (): Doc => {
    const d = structuredClone(place({ scale: 2, rotation: 15 }).doc);
    return structuredClone(
      runCommands([{ command: "catalog.update_part", args: { id: "i1", shape: { kind: "rect", width: 50, height: 50 } } }], d).doc,
    );
  };

  it("takes the new contour and revision and keeps position, scale, rotation and thickness", () => {
    const d = placedAndChanged();
    d.parts.id1 = { ...d.parts.id1!, ownThickness: 6 };
    const part = runCommands([{ command: "part.refresh", args: { id: "id1" } }], d).doc.parts.id1!;
    expect(part.catalogRevision).toBe(2);
    expect(part.fassung.contour.rings[0]!.points[1]).toEqual([50, 0]);
    expect(part).toMatchObject({ x: 100, y: 50, scaleX: 2, scaleY: 2, rotation: 15, ownThickness: 6 });
  });

  it("explains a deleted catalog part and a deleted variant", () => {
    const gone = placedAndChanged();
    gone.catalogItems = {};
    expect(failure(() => runCommands([{ command: "part.refresh", args: { id: "id1" } }], gone)).message).toContain("deleted");
    const noVariant = placedAndChanged();
    noVariant.catalogVariants = {};
    expect(failure(() => runCommands([{ command: "part.refresh", args: { id: "id1" } }], noVariant)).message).toContain("variant");
    expect(failure(() => runCommands([{ command: "part.refresh", args: { id: "nope" } }], doc())).code).toBe("invalid_input");
  });
});

describe("part.replace", () => {
  it("uses another catalog part and keeps the placement", () => {
    const d = structuredClone(place({ scale: 2, rotation: 15 }).doc);
    d.catalogItems.i2 = catalogItem({ id: "i2", name: "Haus", revision: 3 });
    d.catalogVariants.v2 = variant({ id: "v2", itemId: "i2" });
    const part = runCommands([{ command: "part.replace", args: { id: "id1", item: "i2" } }], d).doc.parts.id1!;
    expect(part).toMatchObject({ catalogItemId: "i2", variantId: "v2", catalogRevision: 3, x: 100, y: 50, scaleX: 2, rotation: 15 });
  });

  it("refuses an item without a variant", () => {
    const d = structuredClone(place({}).doc);
    d.catalogItems.i2 = catalogItem({ id: "i2" });
    expect(failure(() => runCommands([{ command: "part.replace", args: { id: "id1", item: "i2" } }], d)).message).toContain("no variant");
  });
});

describe("catalog.promote", () => {
  it("creates a catalog part from a placed part with its scale baked in, its material, color and tags", () => {
    const d = structuredClone(place({ scale: 2 }).doc);
    const out = runCommands([{ command: "catalog.promote", args: { part: "id1", name: "Große Tanne" } }], d);
    const [itemId, variantId] = out.results[0]!.ids;
    expect(out.doc.catalogItems[itemId!]).toMatchObject({ name: "Große Tanne", width: 20, height: 20, revision: 1, itemKind: "part" });
    expect(out.doc.catalogVariants[variantId!]).toMatchObject({ itemId, materialId: "m1", colorId: "c1", sizeMode: "free" });
    expect(Object.values(out.doc.catalogItemTags).filter((t) => t.itemId === itemId).map((t) => t.tag).sort()).toEqual(["Baum", "Tanne"]);
    expect(Object.values(out.doc.catalogVariantColors).filter((c) => c.variantId === variantId).map((c) => c.colorId)).toEqual(["c1"]);
    expect(out.doc.parts.id1).toEqual(d.parts.id1);
  });

  it("refuses when the material of the part no longer exists", () => {
    const d = structuredClone(place({}).doc);
    d.materials = {};
    expect(failure(() => runCommands([{ command: "catalog.promote", args: { part: "id1" } }], d)).message).toContain("material");
  });
});

describe("part.place with a relative place", () => {
  /** House 40 x 30 at x 100, y 10 (anchor middle of the bottom edge), then a 10 x 10 part next to it. */
  const withHouse = (): Doc => {
    const d = doc();
    d.catalogItems.house = catalogItem({ id: "house", name: "Haus", contour: { rings: [{ points: [[0, 0], [40, 0], [40, 30], [0, 30]] }] }, width: 40, height: 30 });
    d.catalogVariants.vh = variant({ id: "vh", itemId: "house" });
    return structuredClone(
      runCommands([{ command: "part.place", args: { project: "p1", item: "house", layer: "l1", place: { x: 100, y: 10 } } }], d).doc,
    );
  };
  const next = (place: Record<string, unknown>, d = withHouse()) =>
    runCommands([{ command: "part.place", args: { project: "p1", item: "i1", layer: "l1", place } }], d, undefined, false, 10);

  it("puts it to the right of the house with a 10 mm gap on the same base line", () => {
    const placed = next({ relativeTo: "id1", edge: "right", offset: 10 }).doc.parts.id11!;
    // House box x 80..120. The 10 x 10 part's box starts at 130, so its anchor (middle) is at 135.
    expect(placed.x).toBe(135);
    expect(placed.y).toBe(10);
  });

  it("supports left, above, center and alignments", () => {
    const at = (place: Record<string, unknown>) => {
      const { x, y } = next(place).doc.parts.id11!;
      return [x, y];
    };
    expect(at({ relativeTo: "id1", edge: "left", offset: 5 })).toEqual([70, 10]);
    expect(at({ relativeTo: "id1", edge: "top" })).toEqual([100, 40]);
    expect(at({ relativeTo: "id1", edge: "top", align: "left" })).toEqual([85, 40]);
    expect(at({ relativeTo: "id1", edge: "right", align: "top" })).toEqual([125, 30]);
    expect(at({ relativeTo: "id1", center: true })).toEqual([100, 20]);
  });

  it("measures a rotated and scaled new part by its real box", () => {
    const d = withHouse();
    const out = runCommands(
      [{ command: "part.place", args: { project: "p1", item: "i1", layer: "l1", scale: 2, place: { relativeTo: "id1", edge: "right" } } }],
      d,
      undefined,
      false,
      10,
    );
    // Scaled to 20 x 20: box starts at 120, anchor in the middle at 130.
    expect(out.doc.parts.id11!.x).toBe(130);
  });

  it("places relative to the build space", () => {
    const d = withHouse();
    d.projects.p1 = project({ boundsW: 600, boundsH: 400 });
    const at = (place: Record<string, unknown>) => {
      const { x, y } = next(place, d).doc.parts.id11!;
      return [x, y];
    };
    expect(at({ bounds: "center" })).toEqual([300, 195]);
    expect(at({ bounds: "left", offset: 20 })).toEqual([25, 195]);
    expect(at({ bounds: "bottom", offset: 10 })).toEqual([300, 10]);
    expect(at({ bounds: "top", offset: 10 })).toEqual([300, 380]);
  });

  it("fails with a cause: no build space, unknown reference, missing edge, mixed forms, bad align", () => {
    expect(failure(() => next({ bounds: "center" })).message).toContain("build space");
    expect(failure(() => next({ relativeTo: "zz", edge: "right" })).code).toBe("not_found");
    expect(failure(() => next({ relativeTo: "id1" })).path).toBe("commands[0].args.place.edge");
    expect(failure(() => next({ relativeTo: "id1", edge: "right", x: 1, y: 1 })).message).toContain("only one form");
    expect(failure(() => next({})).validValues).toEqual(["x and y", "relativeTo", "bounds", "template"]);
    expect(failure(() => next({ x: 5 })).code).toBe("invalid_input");
    expect(failure(() => next({ relativeTo: "id1", edge: "right", align: "left" })).validValues).toEqual(["bottom", "top", "center"]);
  });

  it("does not take a reference from another project", () => {
    const d = withHouse();
    d.projects.p2 = project({ id: "p2" });
    d.layers.l9 = layer({ id: "l9", projectId: "p2" });
    const error = failure(() =>
      runCommands([{ command: "part.place", args: { project: "p2", item: "i1", layer: "l9", place: { relativeTo: "id1", edge: "right" } } }], d),
    );
    expect(error.code).toBe("not_found");
  });

  it("an object is the box of its parts", () => {
    const d = withHouse();
    d.objects.o1 = { id: "o1", projectId: "p1", catalogItemId: null, name: "Gruppe", tags: [], anchorX: 0.5, anchorY: 0, x: 0, y: 0, rotation: 0, scale: 1, mirror: false, visible: true, locked: false, origin: { kind: "hand" } };
    d.parts.id1 = { ...d.parts.id1!, objectId: "o1" };
    expect(next({ relativeTo: "o1", edge: "right", offset: 10 }, d).doc.parts.id11!.x).toBe(135);
  });
});
