import { describe, expect, it } from "vitest";
import { catalogItem, color, material, source, variant } from "~~/tests/helpers/builders";
import { runCommands, user } from "~~/tests/helpers/batch";
import { failure } from "~~/tests/helpers/failure";
import { emptyDoc, type Doc } from "~/lib/document/types";

const doc = (): Doc => {
  const d = emptyDoc();
  d.colors.c1 = color();
  d.colors.c2 = color({ id: "c2", name: "Grün", value: "#2e6b3a" });
  d.materials.m1 = material();
  d.materials.m2 = material({ id: "m2", name: "Acryl", kind: "Acryl" });
  d.catalogItems.i1 = catalogItem();
  d.catalogItems.o1 = catalogItem({ id: "o1", itemKind: "object", contour: null });
  return d;
};

const create = (args: Record<string, unknown>, d = doc()) =>
  runCommands([{ command: "variant.create", args: { item: "i1", material: "m1", ...args } }], d);

describe("variant.create", () => {
  it("creates a free variant with the material's color by default", () => {
    const out = create({});
    expect(out.doc.catalogVariants.id1).toEqual({
      id: "id1",
      itemId: "i1",
      position: 0,
      materialId: "m1",
      colorId: null,
      sizeMode: "free",
      sizeMinW: null,
      sizeMinH: null,
      sizeMaxW: null,
      sizeMaxH: null,
      sizes: [],
    });
  });

  it("scenario 1: free 20 to 300 mm with two sources (1.20 and 1.05 EUR)", () => {
    const out = create({
      size: { mode: "free", min: { width: 20, height: 20 }, max: { width: 300, height: 300 } },
      sources: [
        { name: "Holz-Shop", url: "https://example.org/birke", price: { amount: 1.2, currency: "eur" } },
        { name: "Baumarkt", price: { amount: 1.05, currency: "EUR" } },
      ],
    });
    expect(out.doc.catalogVariants.id1).toMatchObject({ sizeMode: "free", sizeMinW: 20, sizeMaxH: 300 });
    expect(out.results[0]!.ids).toEqual(["id1", "id2", "id3"]);
    expect(out.doc.variantSources.id2).toMatchObject({ variantId: "id1", position: 0, name: "Holz-Shop", url: "https://example.org/birke", priceMinor: 120, currency: "EUR" });
    expect(out.doc.variantSources.id3).toMatchObject({ position: 1, priceMinor: 105 });
  });

  it("scenario 1: fixed sizes in a color that replaces the material's", () => {
    const out = create({ material: "m2", color: "c2", size: { mode: "fixed", sizes: [[50, 80], [100, 160], [200, 320]] } });
    expect(out.doc.catalogVariants.id1).toMatchObject({ colorId: "c2", sizeMode: "fixed", sizes: [[50, 80], [100, 160], [200, 320]] });
  });

  it("numbers variants of the same item one after the other", () => {
    const out = runCommands(
      [
        { command: "variant.create", args: { item: "i1", material: "m1" } },
        { command: "variant.create", args: { item: "i1", material: "m2" } },
      ],
      doc(),
    );
    expect([out.doc.catalogVariants.id1!.position, out.doc.catalogVariants.id2!.position]).toEqual([0, 1]);
  });

  it("requires a material for a plate part and names the valid ones", () => {
    const error = failure(() => runCommands([{ command: "variant.create", args: { item: "i1" } }], doc()));
    expect(error.code).toBe("invalid_input");
    expect(error.path).toBe("commands[0].args.material");
    expect(error.validValues).toEqual(["m1", "m2"]);
  });

  it("rejects unknown material, color and item, and objects", () => {
    expect(failure(() => create({ material: "zz" })).validValues).toEqual(["m1", "m2"]);
    expect(failure(() => create({ color: "zz" })).path).toBe("commands[0].args.color");
    expect(failure(() => create({ item: "zz" })).code).toBe("not_found");
    expect(failure(() => create({ item: "o1" })).code).toBe("invalid_input");
  });

  it("holds the size rules of data-model.md", () => {
    const bad = (size: Record<string, unknown>) => failure(() => create({ size }));
    expect(bad({ mode: "fixed" }).path).toBe("commands[0].args.size.sizes");
    expect(bad({ mode: "fixed", sizes: [] }).path).toBe("commands[0].args.size.sizes");
    expect(bad({ mode: "fixed", sizes: [[10, 0]] }).code).toBe("invalid_input");
    expect(bad({ mode: "fixed", sizes: [[10, 10, 10]] }).code).toBe("invalid_input");
    expect(bad({ mode: "fixed", sizes: [[10, 10]], min: { width: 1, height: 1 } }).code).toBe("invalid_input");
    expect(bad({ mode: "free", sizes: [[10, 10]] }).code).toBe("invalid_input");
    expect(bad({ mode: "free", min: { width: 50, height: 10 }, max: { width: 40, height: 20 } }).code).toBe("invalid_input");
    expect(bad({ mode: "free", min: { width: 0, height: 10 } }).path).toBe("commands[0].args.size.min.width");
  });

  it("holds the price rules: not negative, currency required (schema), kept as whole minor units", () => {
    expect(failure(() => create({ sources: [{ price: { amount: -1, currency: "EUR" } }] })).path).toBe(
      "commands[0].args.sources[0].price.amount",
    );
    expect(failure(() => create({ sources: [{ price: { amount: 1 } }] })).code).toBe("invalid_input");
    expect(failure(() => create({ sources: [{ price: { amount: 1, currency: " " } }] })).path).toBe(
      "commands[0].args.sources[0].price.currency",
    );
    expect(create({ sources: [{ price: { amount: 0, currency: "EUR" } }] }).doc.variantSources.id2!.priceMinor).toBe(0);
  });

  it("a bad source leaves no variant behind (all or nothing)", () => {
    const d = doc();
    expect(() => create({ sources: [{ price: { amount: -1, currency: "EUR" } }] }, d)).toThrow();
    expect(d.catalogVariants).toEqual({});
  });
});

describe("variant.update", () => {
  const withVariant = (): Doc => {
    const d = doc();
    d.catalogVariants.v1 = variant({ colorId: "c2" });
    return d;
  };
  const update = (args: Record<string, unknown>) =>
    runCommands([{ command: "variant.update", args: { id: "v1", ...args } }], withVariant());

  it("changes material and switches the size mode, replacing the old columns", () => {
    const first = withVariant();
    first.catalogVariants.v1 = variant({ sizeMode: "free", sizeMinW: 10, sizeMinH: 10, sizeMaxW: 50, sizeMaxH: 50 });
    const out = runCommands(
      [{ command: "variant.update", args: { id: "v1", material: "m2", size: { mode: "fixed", sizes: [[20, 30]] } } }],
      first,
    );
    expect(out.doc.catalogVariants.v1).toMatchObject({ materialId: "m2", sizeMode: "fixed", sizes: [[20, 30]], sizeMinW: null, sizeMaxW: null });
  });

  it("clearColor goes back to the material's color", () => {
    expect(update({ clearColor: true }).doc.catalogVariants.v1!.colorId).toBeNull();
    expect(failure(() => update({ color: "c1", clearColor: true })).code).toBe("invalid_input");
  });

  it("needs a field and validates references", () => {
    expect(failure(() => update({})).code).toBe("invalid_input");
    expect(failure(() => update({ material: "zz" })).code).toBe("invalid_input");
    expect(failure(() => runCommands([{ command: "variant.update", args: { id: "zz", material: "m1" } }], doc())).code).toBe("not_found");
  });
});

describe("variant.delete", () => {
  it("deletes the variant with its sources and leaves other variants alone", () => {
    const d = doc();
    d.catalogVariants.v1 = variant();
    d.catalogVariants.v2 = variant({ id: "v2", position: 1 });
    d.variantSources.s1 = source();
    d.variantSources.s2 = source({ id: "s2", variantId: "v2" });
    const out = runCommands([{ command: "variant.delete", args: { id: "v1" } }], d, user, true);
    expect(Object.keys(out.doc.catalogVariants)).toEqual(["v2"]);
    expect(Object.keys(out.doc.variantSources)).toEqual(["s2"]);
  });
});

describe("colors of a variant", () => {
  const withColors = (): Doc => {
    const d = doc();
    d.colors.c3 = color({ id: "c3", name: "Rot", value: "#aa2222" });
    d.catalogVariants.v1 = variant();
    return d;
  };
  const run = (commands: { command: string; args: Record<string, unknown> }[], d = withColors()) => runCommands(commands, d);
  const colorsOf = (d: Doc, v = "v1") =>
    Object.values(d.catalogVariantColors).filter((c) => c.variantId === v).sort((a, b) => a.position - b.position).map((c) => c.colorId);

  it("creates a variant with a list of colors, the first one is mirrored", () => {
    const out = create({ colors: ["c2", "c1", "c2"] });
    expect(colorsOf(out.doc, "id1")).toEqual(["c2", "c1"]);
    expect(out.doc.catalogVariants.id1!.colorId).toBe("c2");
  });

  it("treats color as a list of one and refuses both together", () => {
    expect(colorsOf(create({ color: "c2" }).doc, "id1")).toEqual(["c2"]);
    const error = failure(() => create({ color: "c1", colors: ["c2"] }));
    expect(error.code).toBe("invalid_input");
    expect(error.path).toBe("commands[0].args.color");
  });

  it("names the colors that exist when one is unknown", () => {
    const error = failure(() => create({ colors: ["c1", "zz"] }));
    expect(error.path).toBe("commands[0].args.colors[1]");
    expect(error.validValues).toEqual(["c1", "c2"]);
  });

  it("FR-002: two colors share one source and one size", () => {
    const d = withColors();
    d.variantSources.s1 = source();
    const out = run(
      [
        { command: "variant.update", args: { id: "v1", colors: ["c1", "c2"], size: { mode: "fixed", sizes: [[50, 80]] } } },
        { command: "source.update", args: { id: "s1", name: "Neuer Shop" } },
      ],
      d,
    );
    expect(colorsOf(out.doc)).toEqual(["c1", "c2"]);
    expect(Object.values(out.doc.variantSources).filter((s) => s.variantId === "v1")).toHaveLength(1);
    expect(out.doc.variantSources.s1!.name).toBe("Neuer Shop");
    expect(out.doc.catalogVariants.v1).toMatchObject({ sizeMode: "fixed", sizes: [[50, 80]] });
  });

  it("variant.update replaces the list; clearColor empties it", () => {
    const d = withColors();
    const first = run([{ command: "variant.update", args: { id: "v1", colors: ["c1", "c2"] } }], d);
    const replaced = run([{ command: "variant.update", args: { id: "v1", colors: ["c3"] } }], first.doc);
    expect(colorsOf(replaced.doc)).toEqual(["c3"]);
    expect(replaced.doc.catalogVariants.v1!.colorId).toBe("c3");
    const cleared = run([{ command: "variant.update", args: { id: "v1", clearColor: true } }], replaced.doc);
    expect(colorsOf(cleared.doc)).toEqual([]);
    expect(cleared.doc.catalogVariants.v1!.colorId).toBeNull();
  });

  it("variant.add_color appends, and does nothing for a color that is there", () => {
    const once = run([{ command: "variant.add_color", args: { id: "v1", color: "c2" } }]);
    const twice = run([{ command: "variant.add_color", args: { id: "v1", color: "c2" } }, { command: "variant.add_color", args: { id: "v1", color: "c3" } }, { command: "variant.add_color", args: { id: "v1", color: "c2" } }]);
    expect(colorsOf(once.doc)).toEqual(["c2"]);
    expect(colorsOf(twice.doc)).toEqual(["c2", "c3"]);
    expect(failure(() => run([{ command: "variant.add_color", args: { id: "v1", color: "zz" } }])).validValues).toEqual(["c1", "c2", "c3"]);
  });

  it("variant.remove_color removes one; when it was the first, the next moves up", () => {
    const d = run([{ command: "variant.update", args: { id: "v1", colors: ["c1", "c2", "c3"] } }]).doc;
    const out = run([{ command: "variant.remove_color", args: { id: "v1", color: "c1" } }], d);
    expect(colorsOf(out.doc)).toEqual(["c2", "c3"]);
    expect(out.doc.catalogVariants.v1!.colorId).toBe("c2");
    expect(failure(() => run([{ command: "variant.remove_color", args: { id: "v1", color: "c1" } }], out.doc)).validValues).toEqual(["c2", "c3"]);
  });

  it("is refused while a catalog object holds the color, and names the object", () => {
    const d = structuredClone(run([{ command: "variant.update", args: { id: "v1", colors: ["c1", "c2"] } }]).doc);
    d.catalogItems.o1!.name = "Krippe";
    d.catalogObjectMembers.x1 = {
      id: "x1", objectId: "o1", itemId: "i1", variantId: "v1", dx: 0, dy: 0, rotation: 0, scaleX: 1, scaleY: 1, mirror: false,
      layerOffset: 0, depthOffset: 0, ownThickness: null, colorId: "c2",
    };
    const removal = failure(() => run([{ command: "variant.remove_color", args: { id: "v1", color: "c2" } }], d));
    expect(removal.code).toBe("invalid_input");
    expect(removal.message).toContain("Krippe");
    const update = failure(() => run([{ command: "variant.update", args: { id: "v1", colors: ["c1"] } }], d));
    expect(update.message).toContain("Krippe");
    expect(update.path).toBe("commands[0].args.colors");
    expect(colorsOf(d)).toEqual(["c1", "c2"]);
  });

  it("variant.delete removes the color rows of the variant only", () => {
    const d = structuredClone(run([{ command: "variant.update", args: { id: "v1", colors: ["c1", "c2"] } }]).doc);
    d.catalogVariants.v2 = variant({ id: "v2", position: 1 });
    d.catalogVariantColors["v2:c1"] = { id: "v2:c1", variantId: "v2", colorId: "c1", position: 0 };
    const out = runCommands([{ command: "variant.delete", args: { id: "v1" } }], d, user, true);
    expect(Object.keys(out.doc.catalogVariantColors)).toEqual(["v2:c1"]);
  });
});
