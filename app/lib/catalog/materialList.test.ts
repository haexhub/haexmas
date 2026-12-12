import { describe, expect, it } from "vitest";
import { color, material } from "~~/tests/helpers/builders";
import { emptyDoc } from "~/lib/document/types";
import { listMaterials } from "./materialList";

describe("listMaterials", () => {
  it("names the texture where it names the color of a material, null for a plain color", () => {
    const d = emptyDoc();
    d.colors.c1 = color({ id: "c1", name: "Eiche", value: "#a9743c", texture: "wood-dark" });
    d.colors.c2 = color({ id: "c2", name: "Weiß", value: "#f5f5f0", texture: null });
    d.materials.m1 = material({ id: "m1", name: "Eichenholz", colorId: "c1" });
    d.materials.m2 = material({ id: "m2", name: "Karton", colorId: "c2" });
    const byName = Object.fromEntries(listMaterials(d, new Map()).map((m) => [m.name, m]));
    expect(byName.Eichenholz!.color).toEqual({ id: "c1", name: "Eiche", value: "#a9743c", texture: "wood-dark" });
    expect(byName.Karton!.color).toEqual({ id: "c2", name: "Weiß", value: "#f5f5f0", texture: null });
  });

  it("gives the texture key as it is, also one this version does not know", () => {
    const d = emptyDoc();
    d.colors.c1 = color({ id: "c1", texture: "marble" });
    d.materials.m1 = material({ id: "m1", colorId: "c1" });
    expect(listMaterials(d, new Map())[0]!.color!.texture).toBe("marble");
  });

  it("leaves the color out for a material whose color is gone", () => {
    const d = emptyDoc();
    d.materials.m1 = material({ id: "m1", colorId: "gone" });
    expect(listMaterials(d, new Map())[0]).toMatchObject({ color: null, transparency: null });
  });
});
