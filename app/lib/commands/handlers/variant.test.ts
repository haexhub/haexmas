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
