import { describe, expect, it } from "vitest";
import { textureOf } from "~/lib/render/textures";
import { DEFAULT_COLORS, DEFAULT_MATERIALS } from "./defaults";

describe("default materials and colors", () => {
  it("cover the kinds named in FR-010", () => {
    const kinds = DEFAULT_MATERIALS.map((m) => m.kind);
    for (const kind of ["Sperrholz", "Holz", "Acryl", "Pappe", "Filz", "Metall"]) expect(kinds).toContain(kind);
    expect(DEFAULT_MATERIALS.filter((m) => m.kind === "Acryl").map((m) => m.name)).toEqual(["Acryl klar", "Acryl opal"]);
  });

  it("have unique ids and names (ignoring case), valid values and positive thicknesses", () => {
    expect(new Set(DEFAULT_COLORS.map((c) => c.id)).size).toBe(DEFAULT_COLORS.length);
    expect(new Set(DEFAULT_COLORS.map((c) => c.name.toLowerCase())).size).toBe(DEFAULT_COLORS.length);
    for (const color of DEFAULT_COLORS) expect(color.value).toMatch(/^#[0-9a-f]{6}$/);
    for (const material of DEFAULT_MATERIALS) expect(material.defaultThickness).toBeGreaterThan(0);
  });

  it("let every material point at an existing color", () => {
    const ids = new Set(DEFAULT_COLORS.map((c) => c.id));
    for (const material of DEFAULT_MATERIALS) expect(ids.has(material.colorId), material.name).toBe(true);
  });

  it("make acryl clear see-through and opal translucent", () => {
    const color = (materialId: string) =>
      DEFAULT_COLORS.find((c) => c.id === DEFAULT_MATERIALS.find((m) => m.id === materialId)!.colorId)!;
    expect(color("default-material-acryl-klar").transparency).toBe("clear");
    expect(color("default-material-acryl-opal").transparency).toBe("translucent");
  });
});

describe("default colors with a texture (FR-017)", () => {
  it("gives the wood color a known texture and no other color one", () => {
    const withTexture = DEFAULT_COLORS.filter((c) => c.texture !== null);
    expect(withTexture.map((c) => c.id)).toEqual(["default-color-natur"]);
    for (const color of withTexture) expect(textureOf(color.texture), color.name).toBeDefined();
  });

  it("lets the wood materials take the textured color and acryl none", () => {
    const textureOfMaterial = (id: string) => {
      const material = DEFAULT_MATERIALS.find((m) => m.id === id)!;
      return DEFAULT_COLORS.find((c) => c.id === material.colorId)!.texture;
    };
    expect(textureOfMaterial("default-material-sperrholz")).toBe("wood-light");
    expect(textureOfMaterial("default-material-vollholz")).toBe("wood-light");
    expect(textureOfMaterial("default-material-acryl-klar")).toBeNull();
    expect(textureOfMaterial("default-material-acryl-opal")).toBeNull();
  });
});
