import { describe, expect, it } from "vitest";
import { makePreview } from "./preview";
import { previewMask } from "./previewUrl";

describe("previewMask", () => {
  it("wraps the SVG as an encoded data URL for CSS", () => {
    const svg = makePreview({ rings: [{ points: [[0, 0], [10, 0], [10, 10], [0, 10]] }] });
    const mask = previewMask(svg);
    expect(mask.startsWith('url("data:image/svg+xml,%3Csvg')).toBe(true);
    expect(decodeURIComponent(mask.slice('url("data:image/svg+xml,'.length, -2))).toBe(svg);
    expect(mask).not.toContain("<");
  });

  it("is none for a part without a preview", () => {
    expect(previewMask("")).toBe("none");
  });
});
