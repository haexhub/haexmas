import { describe, expect, it } from "vitest";
import { formatSizes, parseMm, parseSizes } from "./sizeText";

describe("parseSizes", () => {
  it("reads several sizes in the usual spellings", () => {
    expect(parseSizes("40x30, 60x45").sizes).toEqual([[40, 30], [60, 45]]);
    expect(parseSizes("40 × 30; 60 × 45").sizes).toEqual([[40, 30], [60, 45]]);
    expect(parseSizes("12,5 x 7,5").sizes).toEqual([[12.5, 7.5]]);
    expect(parseSizes("10*20\n30x40").sizes).toEqual([[10, 20], [30, 40]]);
  });

  it("is empty for empty text", () => {
    expect(parseSizes("  ")).toEqual({ sizes: [] });
  });

  it("names the first piece that is no size", () => {
    expect(parseSizes("40x30, breit")).toEqual({ sizes: [[40, 30]], bad: "breit" });
    expect(parseSizes("0x5").bad).toBe("0x5");
    expect(parseSizes("40x").bad).toBe("40x");
  });
});

describe("formatSizes", () => {
  it("writes sizes the way parseSizes reads them", () => {
    const sizes: [number, number][] = [[40, 30], [12.5, 7.25]];
    expect(formatSizes(sizes)).toBe("40 × 30; 12.5 × 7.25");
    expect(parseSizes(formatSizes(sizes)).sizes).toEqual(sizes);
  });
});

describe("parseMm", () => {
  it("is a positive number, null for an empty field, bad for the rest", () => {
    expect(parseMm("42")).toBe(42);
    expect(parseMm("4,5")).toBe(4.5);
    expect(parseMm("  ")).toBeNull();
    expect(parseMm("0")).toBe("bad");
    expect(parseMm("-3")).toBe("bad");
    expect(parseMm("abc")).toBe("bad");
  });
});
