import { describe, expect, it } from "vitest";
import { createTestStorage } from "~~/tests/helpers/testDb";
import { catalogItem, color, material, source, variant } from "~~/tests/helpers/builders";
import { failure } from "~~/tests/helpers/failure";
import { DocumentStore } from "~/lib/document/store";
import { emptyDoc, type Doc } from "~/lib/document/types";
import { tables } from "~/database/schemas";
import { addTags, cleanTags } from "./tags";
import { searchCatalog } from "./search";

/** Wald: a few items with tags, variants and prices. */
const doc = (): Doc => {
  const d = emptyDoc();
  d.colors.natur = color({ id: "natur", name: "Natur" });
  d.colors.gruen = color({ id: "gruen", name: "Grün", value: "#2e6b3a" });
  d.materials.birke = material({ id: "birke", name: "Birkensperrholz", colorId: "natur" });
  d.materials.acryl = material({ id: "acryl", name: "Acryl", kind: "Acryl", colorId: "gruen" });

  d.catalogItems.tanne = catalogItem({ id: "tanne", name: "Tanne", width: 60 });
  addTags(d, "tanne", cleanTags(["Baum", "Nadelbaum"]));
  d.catalogVariants.v1 = variant({ id: "v1", itemId: "tanne", materialId: "birke", position: 0 });
  d.catalogVariants.v2 = variant({ id: "v2", itemId: "tanne", materialId: "acryl", position: 1, sizeMode: "fixed", sizes: [[50, 80], [100, 160]] });
  d.variantSources.s1 = source({ id: "s1", variantId: "v1", priceMinor: 120, currency: "EUR" });
  d.variantSources.s2 = source({ id: "s2", variantId: "v1", priceMinor: 105, currency: "EUR", position: 1 });
  d.variantSources.s3 = source({ id: "s3", variantId: "v2", priceMinor: 900, currency: "EUR" });

  d.catalogItems.haus = catalogItem({ id: "haus", name: "Fachwerkhaus", width: 120, originKind: "agent", originAgent: "Claude", originBrief: "Dorf" });
  addTags(d, "haus", cleanTags(["Gebäude", "Dorf"]));
  d.catalogVariants.v3 = variant({ id: "v3", itemId: "haus", materialId: "birke" });

  d.catalogItems.laterne = catalogItem({ id: "laterne", itemKind: "object", name: "Laterne", contour: null, width: 20 });
  addTags(d, "laterne", cleanTags(["Dorf", "Licht"]));
  return d;
};

const names = (d: Doc, q: Parameters<typeof searchCatalog>[1]) => searchCatalog(d, q).items.map((i) => i.name);

describe("searchCatalog", () => {
  it("finds 'Tanne' written in lower case, by name and by tag (scenario 1)", () => {
    expect(names(doc(), { query: "tanne" })).toEqual(["Tanne"]);
    expect(names(doc(), { query: "nadel" })).toEqual(["Tanne"]);
  });

  it("matches several words as AND over name and tags", () => {
    expect(names(doc(), { query: "dorf haus" })).toEqual(["Fachwerkhaus"]);
    expect(names(doc(), { query: "dorf tanne" })).toEqual([]);
  });

  it("needs all given tags, ignoring case", () => {
    expect(names(doc(), { tags: ["baum", "TANNE"] })).toEqual([]);
    expect(names(doc(), { tags: ["baum", "nadelbaum"] })).toEqual(["Tanne"]);
    expect(names(doc(), { tags: ["dorf"] })).toEqual(["Fachwerkhaus", "Laterne"]);
  });

  it("filters by kind, origin and width", () => {
    expect(names(doc(), { kind: "object" })).toEqual(["Laterne"]);
    expect(names(doc(), { kind: "part" })).toEqual(["Fachwerkhaus", "Tanne"]);
    expect(names(doc(), { kind: "plate" })).toEqual(["Fachwerkhaus", "Tanne"]);
    expect(names(doc(), { origin: "agent" })).toEqual(["Fachwerkhaus"]);
    expect(names(doc(), { size: { minWidth: 100 } })).toEqual(["Fachwerkhaus"]);
    expect(names(doc(), { size: { maxWidth: 60 } })).toEqual(["Laterne", "Tanne"]);
  });

  it("filters by material and color through the variants, by name or id", () => {
    expect(names(doc(), { material: "acryl" })).toEqual(["Tanne"]);
    expect(names(doc(), { material: "Birkensperrholz" })).toEqual(["Fachwerkhaus", "Tanne"]);
    expect(names(doc(), { color: "grün" })).toEqual(["Tanne"]);
    expect(names(doc(), { color: "natur" })).toEqual(["Fachwerkhaus", "Tanne"]);
  });

  it("lists every color of a variant in order, and a color filter finds an item by any of them (FR-003)", () => {
    const d = doc();
    d.colors.rot = color({ id: "rot", name: "Rot", value: "#aa2222", texture: "veneer" });
    d.catalogVariantColors["v3:rot"] = { id: "v3:rot", variantId: "v3", colorId: "rot", position: 0 };
    d.catalogVariantColors["v3:natur"] = { id: "v3:natur", variantId: "v3", colorId: "natur", position: 1 };
    expect(names(d, { color: "rot" })).toEqual(["Fachwerkhaus"]);
    expect(names(d, { color: "natur" })).toEqual(["Fachwerkhaus", "Tanne"]);
    const [haus] = searchCatalog(d, { ids: ["haus"] }).items;
    expect(haus!.variants[0]!.colors).toEqual([
      { id: "rot", name: "Rot", value: "#aa2222", texture: "veneer" },
      { id: "natur", name: "Natur", value: "#d9b27c", texture: null },
    ]);
  });

  it("filters by the lowest price in one currency", () => {
    expect(names(doc(), { maxPrice: { amount: 1.1, currency: "eur" } })).toEqual(["Tanne"]);
    expect(names(doc(), { maxPrice: { amount: 1, currency: "EUR" } })).toEqual([]);
    expect(names(doc(), { maxPrice: { amount: 5, currency: "USD" } })).toEqual([]);
  });

  it("lists variants without contour and with the lowest price and the number of sources", () => {
    const [tanne] = searchCatalog(doc(), { query: "tanne" }).items;
    expect(tanne).not.toHaveProperty("contour");
    expect(tanne!.variants.map((v) => [v.id, v.material?.name, v.colors.map((c) => c.name), v.lowestPrice, v.sources])).toEqual([
      ["v1", "Birkensperrholz", ["Natur"], { amount: 1.05, currency: "EUR" }, 2],
      ["v2", "Acryl", ["Grün"], { amount: 9, currency: "EUR" }, 1],
    ]);
    expect(tanne!.variants[1]!.size).toEqual({ mode: "fixed", sizes: [[50, 80], [100, 160]] });
    expect(tanne).toMatchObject({ kind: "part", tags: ["Baum", "Nadelbaum"], dimensions: { width: 60, height: 10 }, revision: 1, origin: { kind: "hand" } });
  });

  it("full depth adds contour and complete sources; ids give the full state", () => {
    const [tanne] = searchCatalog(doc(), { query: "tanne", depth: "full" }).items;
    expect(tanne!.contour).not.toBeUndefined();
    expect(tanne!.variants[0]!.sources).toEqual([
      expect.objectContaining({ id: "s1", price: { amount: 1.2, currency: "EUR" } }),
      expect.objectContaining({ id: "s2", price: { amount: 1.05, currency: "EUR" } }),
    ]);
    const byId = searchCatalog(doc(), { ids: ["haus", "nope", "tanne"] });
    expect(byId.items.map((i) => i.id)).toEqual(["haus", "tanne"]);
    expect(byId.items[0]!.contour).not.toBeUndefined();
  });

  it("shows the members of an object in full depth", () => {
    const d = doc();
    d.catalogObjectMembers.m1 = {
      id: "m1", objectId: "laterne", itemId: "tanne", variantId: "v1", dx: 5, dy: 0, rotation: 0, scaleX: 1, scaleY: 1, mirror: false, layerOffset: 1, depthOffset: 0, ownThickness: null, colorId: null,
    };
    const [laterne] = searchCatalog(d, { ids: ["laterne"] }).items;
    expect(laterne!.members).toEqual([expect.objectContaining({ itemId: "tanne", dx: 5, layerOffset: 1, color: null })]);
  });

  it("pages with limit and offset and reports the total", () => {
    const d = doc();
    const page = searchCatalog(d, { limit: 2, offset: 1 });
    expect(page.items.map((i) => i.name)).toEqual(["Laterne", "Tanne"]);
    expect(page).toMatchObject({ total: 3, limit: 2, offset: 1 });
    expect(searchCatalog(d, {}).limit).toBe(20);
  });

  it("rejects a limit above 100 and a negative offset", () => {
    expect(failure(() => searchCatalog(doc(), { limit: 101 })).path).toBe("limit");
    expect(failure(() => searchCatalog(doc(), { limit: 0 })).code).toBe("invalid_input");
    expect(failure(() => searchCatalog(doc(), { offset: -1 })).path).toBe("offset");
  });
});

describe("searchCatalog on a catalog of 500 items in the database (SC-021)", () => {
  it("answers under one second and still finds 'tanne'", async () => {
    const storage = await createTestStorage();
    const store = new DocumentStore(storage);
    const colorRow = color();
    await storage.orm.insert(tables.colors).values(colorRow);
    await storage.orm.insert(tables.materials).values(material());
    for (let batch = 0; batch < 5; batch++) {
      const items = Array.from({ length: 100 }, (_, k) => {
        const n = batch * 100 + k;
        return catalogItem({ id: `i${n}`, name: n === 321 ? "Tanne" : `Teil ${n}` });
      });
      await storage.orm.insert(tables.catalogItems).values(items);
      await storage.orm.insert(tables.catalogItemTags).values(
        items.map((item, k) => ({ id: `${item.id}:baum`, itemId: item.id, tag: k % 2 === 0 ? "Baum" : "Haus", tagKey: k % 2 === 0 ? "baum" : "haus" })),
      );
      await storage.orm.insert(tables.catalogVariants).values(items.map((item) => ({ ...variant({ id: `v-${item.id}`, itemId: item.id }) })));
    }
    await store.loadCatalog();

    const start = performance.now();
    const byName = searchCatalog(store.doc, { query: "tanne" });
    const byTags = searchCatalog(store.doc, { tags: ["baum"], material: "Birkensperrholz", limit: 100 });
    const elapsed = performance.now() - start;

    expect(byName.items.map((i) => i.name)).toEqual(["Tanne"]);
    expect(byTags.total).toBe(250);
    expect(elapsed).toBeLessThan(1000);
  });
});
