import { describe, expect, it } from "vitest";
import { fromMinor, lowestPrice, lowestPrices, toMinor } from "./price";

const source = (priceMinor: number | null, currency: string | null) => ({ priceMinor, currency });

describe("toMinor and fromMinor", () => {
  it("convert with the digits of the currency", () => {
    expect(toMinor(1.2, "EUR")).toBe(120);
    expect(toMinor(1.05, "EUR")).toBe(105);
    expect(toMinor(1.005, "EUR")).toBe(101);
    expect(toMinor(300, "JPY")).toBe(300);
    expect(toMinor(1.234, "KWD")).toBe(1234);
    expect(fromMinor(105, "EUR")).toBe(1.05);
  });

  it("avoid float drift for typical prices", () => {
    for (const cents of [1, 7, 29, 115, 1999, 12345]) expect(toMinor(cents / 100, "EUR")).toBe(cents);
  });
});

describe("lowestPrices", () => {
  it("takes the lowest price of the sources (1.20 and 1.05 give 1.05)", () => {
    expect(lowestPrices([source(120, "EUR"), source(105, "EUR")])).toEqual([{ currency: "EUR", priceMinor: 105 }]);
  });

  it("keeps currencies apart and sorts them", () => {
    expect(lowestPrices([source(500, "usd"), source(120, "EUR"), source(450, "USD")])).toEqual([
      { currency: "EUR", priceMinor: 120 },
      { currency: "USD", priceMinor: 450 },
    ]);
  });

  it("ignores sources without a price and handles no sources", () => {
    expect(lowestPrices([source(null, null), source(null, "EUR")])).toEqual([]);
    expect(lowestPrices([])).toEqual([]);
  });

  it("counts a price of 0", () => {
    expect(lowestPrices([source(0, "EUR"), source(100, "EUR")])).toEqual([{ currency: "EUR", priceMinor: 0 }]);
  });
});

describe("lowestPrice", () => {
  it("picks one currency or the first", () => {
    const sources = [source(450, "USD"), source(120, "EUR")];
    expect(lowestPrice(sources, "usd")).toEqual({ currency: "USD", priceMinor: 450 });
    expect(lowestPrice(sources)).toEqual({ currency: "EUR", priceMinor: 120 });
    expect(lowestPrice(sources, "GBP")).toBeNull();
    expect(lowestPrice([])).toBeNull();
  });
});
