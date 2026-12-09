import { describe, expect, it } from "vitest";
import { catalogItem, material, color, source, variant } from "~~/tests/helpers/builders";
import { runCommands, user } from "~~/tests/helpers/batch";
import { failure } from "~~/tests/helpers/failure";
import { emptyDoc, type Doc } from "~/lib/document/types";

const doc = (): Doc => {
  const d = emptyDoc();
  d.colors.c1 = color();
  d.materials.m1 = material();
  d.catalogItems.i1 = catalogItem();
  d.catalogVariants.v1 = variant();
  d.variantSources.s1 = source({ name: "Shop", url: "https://example.org", priceMinor: 120, currency: "EUR" });
  return d;
};

describe("source.add", () => {
  it("adds a source after the existing ones", () => {
    const out = runCommands(
      [{ command: "source.add", args: { variant: "v1", name: " Baumarkt ", orderNo: "A-1", price: { amount: 0.99, currency: "eur" } } }],
      doc(),
    );
    expect(out.doc.variantSources.id1).toMatchObject({ variantId: "v1", position: 1, name: "Baumarkt", orderNo: "A-1", priceMinor: 99, currency: "EUR" });
  });

  it("works without any detail and never touches the url (stored as given)", () => {
    const out = runCommands([{ command: "source.add", args: { variant: "v1", url: "javascript:alert(1)" } }], doc());
    expect(out.doc.variantSources.id1!.url).toBe("javascript:alert(1)");
  });

  it("fails for an unknown variant and a negative price", () => {
    expect(failure(() => runCommands([{ command: "source.add", args: { variant: "zz" } }], doc())).code).toBe("not_found");
    expect(failure(() => runCommands([{ command: "source.add", args: { variant: "v1", price: { amount: -2, currency: "EUR" } } }], doc())).code).toBe(
      "invalid_input",
    );
  });
});

describe("source.update", () => {
  const update = (args: Record<string, unknown>) => runCommands([{ command: "source.update", args: { id: "s1", ...args } }], doc());

  it("changes given fields only, an empty text clears a field", () => {
    const out = update({ name: "", note: "Versand 3 Euro" });
    expect(out.doc.variantSources.s1).toMatchObject({ name: null, note: "Versand 3 Euro", url: "https://example.org", priceMinor: 120 });
  });

  it("sets and clears the price", () => {
    expect(update({ price: { amount: 2.5, currency: "USD" } }).doc.variantSources.s1).toMatchObject({ priceMinor: 250, currency: "USD" });
    expect(update({ clearPrice: true }).doc.variantSources.s1).toMatchObject({ priceMinor: null, currency: null });
  });

  it("refuses contradictory and empty changes", () => {
    expect(failure(() => update({ price: { amount: 1, currency: "EUR" }, clearPrice: true })).code).toBe("invalid_input");
    expect(failure(() => update({})).code).toBe("invalid_input");
    expect(failure(() => runCommands([{ command: "source.update", args: { id: "zz", name: "A" } }], doc())).code).toBe("not_found");
  });
});

describe("source.delete", () => {
  it("deletes only that source", () => {
    const d = doc();
    d.variantSources.s2 = source({ id: "s2" });
    const out = runCommands([{ command: "source.delete", args: { id: "s1" } }], d, user, true);
    expect(Object.keys(out.doc.variantSources)).toEqual(["s2"]);
  });
});
