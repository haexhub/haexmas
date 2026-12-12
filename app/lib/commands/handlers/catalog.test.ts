// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { catalogItem, color, layer, material, part, project, source, variant } from "~~/tests/helpers/builders";
import { agent, runCommands, user } from "~~/tests/helpers/batch";
import { failure } from "~~/tests/helpers/failure";
import { DEFAULT_COLORS, DEFAULT_MATERIALS } from "~/lib/catalog/defaults";
import { addTags, cleanTags, tagsOf } from "~/lib/catalog/tags";
import { emptyDoc, type Doc } from "~/lib/document/types";

const fixture = (name: string) => readFileSync(join(__dirname, "../../../../tests/fixtures/svg", name), "utf8");

describe("catalog.seed_defaults", () => {
  it("adds the bundled materials and colors to an empty catalog", () => {
    const out = runCommands([{ command: "catalog.seed_defaults", args: {} }]);
    expect(Object.keys(out.doc.colors)).toHaveLength(DEFAULT_COLORS.length);
    expect(Object.keys(out.doc.materials)).toHaveLength(DEFAULT_MATERIALS.length);
    expect(out.results[0]!.ids).toHaveLength(DEFAULT_COLORS.length + DEFAULT_MATERIALS.length);
  });

  it("writes the texture of the bundled colors and leaves a catalog with colors as it is (FR-017)", () => {
    const out = runCommands([{ command: "catalog.seed_defaults", args: {} }]);
    expect(out.doc.colors["default-color-natur"]!.texture).toBe("wood-light");
    expect(out.doc.colors["default-color-klar"]!.texture).toBeNull();
    const own = emptyDoc();
    own.colors.c1 = color({ texture: "veneer" });
    const kept = runCommands([{ command: "catalog.seed_defaults", args: {} }], own).doc;
    expect(kept.colors.c1!.texture).toBe("veneer");
    expect(kept.colors["default-color-natur"]).toBeUndefined();
  });

  it("does nothing when the catalog has a color, a material or an item", () => {
    const withColor = emptyDoc();
    withColor.colors.c1 = color();
    const withItem = emptyDoc();
    withItem.catalogItems.i1 = catalogItem();
    for (const doc of [withColor, withItem]) {
      const out = runCommands([{ command: "catalog.seed_defaults", args: {} }], doc);
      expect(out.patches).toEqual([]);
      expect(out.results[0]!.ids).toEqual([]);
    }
  });

  it("run twice in one batch adds the defaults once", () => {
    const out = runCommands([
      { command: "catalog.seed_defaults", args: {} },
      { command: "catalog.seed_defaults", args: {} },
    ]);
    expect(Object.keys(out.doc.colors)).toHaveLength(DEFAULT_COLORS.length);
    expect(out.results[1]!.ids).toEqual([]);
  });
});

const materials = (): Doc => {
  const d = emptyDoc();
  d.colors.c1 = color();
  d.materials.m1 = material();
  return d;
};

const create = (args: Record<string, unknown>, doc = materials(), actor = user) =>
  runCommands([{ command: "catalog.create_part", args: { name: "Tanne", ...args } }], doc, actor);

describe("catalog.create_part", () => {
  it("creates a draft part from a rectangle with tags, size, preview and revision 1", () => {
    const out = create({ shape: { kind: "rect", width: 40, height: 20 }, tags: ["Baum", " tanne ", "Tanne"] });
    expect(out.doc.catalogItems.id1).toMatchObject({
      itemKind: "part",
      name: "Tanne",
      partKind: "plate",
      width: 40,
      height: 20,
      revision: 1,
      originKind: "hand",
      templateKey: null,
    });
    expect(out.doc.catalogItems.id1!.preview).toContain("<svg");
    expect(tagsOf(out.doc, "id1")).toEqual(["Baum", "tanne"]);
    expect(out.results[0]!.ids).toEqual(["id1"]);
    expect(out.results[0]!.summary).toContain("as a draft");
  });

  it("creates the first variant with sources in the same step", () => {
    const out = create({
      shape: { kind: "ellipse", width: 30, height: 30 },
      variant: { material: "m1", size: { mode: "fixed", sizes: [[30, 30]] }, sources: [{ name: "Shop", price: { amount: 1.2, currency: "EUR" } }] },
    });
    expect(out.results[0]!.ids).toEqual(["id1", "id2", "id3"]);
    expect(out.doc.catalogVariants.id2).toMatchObject({ itemId: "id1", materialId: "m1", sizeMode: "fixed" });
    expect(out.doc.variantSources.id3).toMatchObject({ priceMinor: 120 });
    expect(out.results[0]!.summary).not.toContain("draft");
  });

  it("creates the first variant with several colors, and a bad color names the path below variant", () => {
    const d = materials();
    d.colors.c2 = color({ id: "c2", name: "Grün", value: "#2e6b3a" });
    const out = create({ shape: { kind: "rect", width: 10, height: 10 }, variant: { material: "m1", colors: ["c2", "c1"] } }, d);
    expect(Object.values(out.doc.catalogVariantColors).sort((a, b) => a.position - b.position).map((c) => c.colorId)).toEqual(["c2", "c1"]);
    expect(out.doc.catalogVariants.id2!.colorId).toBe("c2");
    const error = failure(() => create({ shape: { kind: "rect", width: 10, height: 10 }, variant: { material: "m1", colors: ["zz"] } }, d));
    expect(error.path).toBe("commands[0].args.variant.colors[0]");
    expect(error.validValues).toEqual(["c1", "c2"]);
  });

  it("reads a polygon and rings and moves the shape to the origin", () => {
    const triangle = create({ polygon: [[100, 100], [120, 100], [110, 118]] });
    expect(triangle.doc.catalogItems.id1!.contour!.rings[0]!.points).toEqual([[0, 0], [20, 0], [10, 18]]);
    const frame = create({
      rings: [
        [[0, 0], [30, 0], [30, 30], [0, 30]],
        [[10, 10], [20, 10], [20, 20], [10, 20]],
      ],
    });
    expect(frame.doc.catalogItems.id1!.contour!.rings).toHaveLength(2);
  });

  it("imports an SVG file, marks the origin as import and keeps source, author and license", () => {
    const out = create({ svg: fixture("frame-with-hole.svg"), origin: { source: "https://example.org/frame", author: "Anna", license: "CC0" } });
    const item = out.doc.catalogItems.id1!;
    expect(item.contour!.rings.length).toBeGreaterThanOrEqual(2);
    expect(item).toMatchObject({ originKind: "import", originSource: "https://example.org/frame", originAuthor: "Anna", originLicense: "CC0" });
  });

  it("reads an svgPath in mm with y flipped and names repairs of open paths in the summary", () => {
    const out = create({ svgPath: "M0 0 L20 0 L20 10 L0 10" });
    expect(out.doc.catalogItems.id1).toMatchObject({ width: 20, height: 10, originKind: "import" });
    expect(out.results[0]!.summary).toContain("Repairs");
  });

  it("records the agent and its brief for an agent", () => {
    const out = create({ shape: { kind: "rect", width: 5, height: 5 } }, materials(), agent);
    expect(out.doc.catalogItems.id1).toMatchObject({ originKind: "agent", originAgent: "Claude", originBrief: "Test" });
  });

  it("needs exactly one contour source and names the possibilities", () => {
    const none = failure(() => create({}));
    expect(none.validValues).toEqual(["svg", "svgPath", "polygon", "rings", "shape"]);
    const two = failure(() => create({ polygon: [[0, 0], [1, 0], [0, 1]], shape: { kind: "rect", width: 1, height: 1 } }));
    expect(two.message).toContain("polygon and shape");
  });

  it("rejects an invalid contour with invalid_contour and the place", () => {
    const bowTie = failure(() => create({ polygon: [[0, 0], [10, 10], [10, 0], [0, 10]] }));
    expect(bowTie.code).toBe("invalid_contour");
    expect(bowTie.message).toContain("crosses itself");
    expect(failure(() => create({ polygon: [[0, 0], [1, 1]] })).code).toBe("invalid_contour");
  });

  it("rejects bad points, an empty name, a broken SVG and a bad deviation, with args paths", () => {
    expect(failure(() => create({ polygon: [[0, 0], [1], [1, 1]] })).path).toBe("commands[0].args.polygon[1]");
    expect(failure(() => create({ name: " ", shape: { kind: "rect", width: 1, height: 1 } })).path).toBe("commands[0].args.name");
    expect(failure(() => create({ svg: fixture("not-svg.svg") })).path).toBe("commands[0].args.svg");
    expect(failure(() => create({ shape: { kind: "rect", width: 1, height: 1 }, maxDeviation: 0 })).path).toBe("commands[0].args.maxDeviation");
  });

  it("an invalid tag or variant leaves no part behind", () => {
    const d = materials();
    expect(() => create({ shape: { kind: "rect", width: 1, height: 1 }, tags: [" "] }, d)).toThrow();
    expect(() => create({ shape: { kind: "rect", width: 1, height: 1 }, variant: {} }, d)).toThrow();
    expect(d.catalogItems).toEqual({});
  });
});

describe("catalog.update_part", () => {
  const withItem = (): Doc => {
    const d = materials();
    d.catalogItems.i1 = catalogItem({ originKind: "import" });
    return d;
  };

  it("replaces the contour, raises the revision and refreshes size and preview", () => {
    const out = runCommands([{ command: "catalog.update_part", args: { id: "i1", shape: { kind: "rect", width: 50, height: 30 } } }], withItem());
    expect(out.doc.catalogItems.i1).toMatchObject({ width: 50, height: 30, revision: 2 });
    expect(out.doc.catalogItems.i1!.preview).toContain('viewBox="0 0 50 30"');
  });

  it("renaming does not change the revision", () => {
    const out = runCommands([{ command: "catalog.update_part", args: { id: "i1", name: "Fichte" } }], withItem());
    expect(out.doc.catalogItems.i1).toMatchObject({ name: "Fichte", revision: 1 });
  });

  it("rejects an invalid new contour and leaves the item as it was", () => {
    const d = withItem();
    expect(failure(() => runCommands([{ command: "catalog.update_part", args: { id: "i1", polygon: [[0, 0], [10, 10], [10, 0], [0, 10]] } }], d)).code).toBe("invalid_contour");
    expect(d.catalogItems.i1!.revision).toBe(1);
  });

  it("needs a field, an existing part, and refuses objects", () => {
    expect(failure(() => runCommands([{ command: "catalog.update_part", args: { id: "i1" } }], withItem())).code).toBe("invalid_input");
    expect(failure(() => runCommands([{ command: "catalog.update_part", args: { id: "zz", name: "A" } }], withItem())).code).toBe("not_found");
    const d = withItem();
    d.catalogItems.o1 = catalogItem({ id: "o1", itemKind: "object", contour: null });
    expect(failure(() => runCommands([{ command: "catalog.update_part", args: { id: "o1", name: "A" } }], d)).code).toBe("invalid_input");
  });
});

describe("catalog.delete_item", () => {
  const full = (): Doc => {
    const d = materials();
    d.catalogItems.i1 = catalogItem();
    d.catalogItems.i2 = catalogItem({ id: "i2", name: "Haus" });
    d.catalogVariants.v1 = variant();
    d.variantSources.s1 = source();
    addTags(d, "i1", cleanTags(["Baum"]));
    addTags(d, "i2", cleanTags(["Baum"]));
    return d;
  };
  const del = (d: Doc, id = "i1") => runCommands([{ command: "catalog.delete_item", args: { id } }], d, user, true);

  it("deletes the item with its variants, sources and tags and leaves the others", () => {
    const out = del(full());
    expect(Object.keys(out.doc.catalogItems)).toEqual(["i2"]);
    expect(out.doc.catalogVariants).toEqual({});
    expect(out.doc.variantSources).toEqual({});
    expect(Object.keys(out.doc.catalogItemTags)).toEqual(["i2:baum"]);
  });

  it("deletes the color rows of its variants and leaves those of other items", () => {
    const d = full();
    d.catalogVariants.v2 = variant({ id: "v2", itemId: "i2" });
    d.catalogVariantColors["v1:c1"] = { id: "v1:c1", variantId: "v1", colorId: "c1", position: 0 };
    d.catalogVariantColors["v2:c1"] = { id: "v2:c1", variantId: "v2", colorId: "c1", position: 0 };
    expect(Object.keys(del(d).doc.catalogVariantColors)).toEqual(["v2:c1"]);
  });

  it("does not touch projects: a placed part keeps its fassung and its reference", () => {
    const d = full();
    d.projects.p1 = project();
    d.layers.l1 = layer();
    d.parts.a = part({ catalogItemId: "i1", variantId: "v1" });
    const before = d.parts.a;
    expect(del(d).doc.parts.a).toEqual(before);
  });

  it("refuses to delete a part that a catalog object still uses, and names the object", () => {
    const d = full();
    d.catalogItems.o1 = catalogItem({ id: "o1", itemKind: "object", contour: null });
    d.catalogObjectMembers.m1 = {
      id: "m1", objectId: "o1", itemId: "i1", variantId: "v1", dx: 0, dy: 0, rotation: 0, scaleX: 1, scaleY: 1, mirror: false, layerOffset: 0, depthOffset: 0, ownThickness: null, colorId: null,
    };
    const error = failure(() => del(d));
    expect(error.code).toBe("conflict");
    expect(error.message).toContain("object o1");
  });

  it("deleting an object removes its member rows but not the parts", () => {
    const d = full();
    d.catalogItems.o1 = catalogItem({ id: "o1", itemKind: "object", contour: null });
    d.catalogObjectMembers.m1 = {
      id: "m1", objectId: "o1", itemId: "i1", variantId: "v1", dx: 0, dy: 0, rotation: 0, scaleX: 1, scaleY: 1, mirror: false, layerOffset: 0, depthOffset: 0, ownThickness: null, colorId: null,
    };
    const out = del(d, "o1");
    expect(out.doc.catalogObjectMembers).toEqual({});
    expect(out.doc.catalogItems.i1).toBeDefined();
  });
});
