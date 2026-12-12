import { describe, expect, it } from "vitest";
import { mix, tones } from "./colorMix";

describe("mix", () => {
  it("keeps the color at 0 and reaches the target at 1", () => {
    expect(mix("#336699", 0, 0)).toBe("#336699");
    expect(mix("#336699", 0, 1)).toBe("#000000");
    expect(mix("#336699", 255, 1)).toBe("#ffffff");
  });

  it("moves every channel by the given share", () => {
    expect(mix("#000000", 255, 0.5)).toBe("#808080");
    expect(mix("#ffffff", 0, 0.5)).toBe("#808080");
  });

  it("holds the share between 0 and 1", () => {
    expect(mix("#336699", 0, -3)).toBe("#336699");
    expect(mix("#336699", 255, 7)).toBe("#ffffff");
  });

  it("reads upper and lower case and answers #rrggbb in lower case", () => {
    expect(mix("#ABCDEF", 0, 0)).toBe("#abcdef");
  });

  it("returns what is not #rrggbb unchanged", () => {
    expect(mix("red", 0, 0.5)).toBe("red");
    expect(mix("#fff", 0, 0.5)).toBe("#fff");
    expect(mix("", 0, 0.5)).toBe("");
  });
});

describe("tones", () => {
  it("is darker toward black and lighter toward white, always #rrggbb", () => {
    const dark = tones("#d9b27c", "dark");
    const light = tones("#d9b27c", "light");
    expect(dark).toMatch(/^#[0-9a-f]{6}$/);
    expect(light).toMatch(/^#[0-9a-f]{6}$/);
    expect(parseInt(dark.slice(1, 3), 16)).toBeLessThan(0xd9);
    expect(parseInt(light.slice(1, 3), 16)).toBeGreaterThan(0xd9);
  });

  it("takes the share of the pattern and has a default", () => {
    expect(tones("#808080", "dark", 1)).toBe("#000000");
    expect(tones("#808080", "light", 1)).toBe("#ffffff");
    expect(tones("#808080", "dark")).toBe(tones("#808080", "dark", 0.25));
  });

  it("keeps black dark and white light without leaving the range", () => {
    expect(tones("#000000", "dark")).toBe("#000000");
    expect(tones("#ffffff", "light")).toBe("#ffffff");
  });
});
