import { describe, expect, it } from "vitest";
import { swatchStyle } from "./swatchStyle";

describe("swatchStyle", () => {
  it("is the color alone without a texture, and transparent without a color", () => {
    expect(swatchStyle("#336699")).toEqual({ backgroundColor: "#336699" });
    expect(swatchStyle("#336699", null)).toEqual({ backgroundColor: "#336699" });
    expect(swatchStyle(null, "veneer")).toEqual({ backgroundColor: "transparent" });
    expect(swatchStyle(undefined)).toEqual({ backgroundColor: "transparent" });
  });

  it("puts the pattern over the color for a known texture", () => {
    const style = swatchStyle("#d9b27c", "wood-light");
    expect(style.backgroundColor).toBe("#d9b27c");
    expect(style.backgroundImage).toMatch(/^url\("data:image\/svg\+xml,[^"]+"\)$/);
    expect(style.backgroundPosition).toBe("center");
  });

  it("draws a texture this version does not know as a plain color", () => {
    expect(swatchStyle("#d9b27c", "marble")).toEqual({ backgroundColor: "#d9b27c" });
  });
});
