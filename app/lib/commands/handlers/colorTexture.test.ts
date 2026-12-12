import { describe, expect, it } from "vitest";
import { catalogItem, color, material, variant } from "~~/tests/helpers/builders";
import { runCommands } from "~~/tests/helpers/batch";
import { emptyDoc, type Doc } from "~/lib/document/types";
import { textureKeys } from "~/lib/render/textures";
import { CommandError } from "../errors";
import { colorCommands } from "./color";

const failure = (fn: () => unknown): CommandError => {
  try {
    fn();
  } catch (error) {
    if (error instanceof CommandError) return error;
    throw error;
  }
  throw new Error("expected a CommandError");
};

/** c1 is offered by the variant of i1 itself, c2 by i2 through its material m2, i3 has another color. */
const doc = (): Doc => {
  const d = emptyDoc();
  d.colors.c1 = color();
  d.colors.c2 = color({ id: "c2", name: "Grün", value: "#2e6b3a" });
  d.colors.c3 = color({ id: "c3", name: "Rot", value: "#b3262e" });
  d.materials.m1 = material();
  d.materials.m2 = material({ id: "m2", name: "Acryl", colorId: "c2" });
  d.catalogItems.i1 = catalogItem({ id: "i1" });
  d.catalogItems.i2 = catalogItem({ id: "i2" });
  d.catalogItems.i3 = catalogItem({ id: "i3" });
  d.catalogVariants.v1 = variant({ id: "v1", itemId: "i1", materialId: "m1", colorId: "c1" });
  d.catalogVariants.v2 = variant({ id: "v2", itemId: "i2", materialId: "m2", colorId: null });
  d.catalogVariants.v3 = variant({ id: "v3", itemId: "i3", materialId: "m1", colorId: "c3" });
  return d;
};

const update = (args: Record<string, unknown>, d: Doc = doc()) => runCommands([{ command: "color.update", args: { id: "c1", ...args } }], d).doc;
const revisions = (d: Doc) => [d.catalogItems.i1!.revision, d.catalogItems.i2!.revision, d.catalogItems.i3!.revision];

describe("color.create with a texture", () => {
  it("stores a known texture and none by default", () => {
    const withTexture = runCommands([{ command: "color.create", args: { name: "Eiche", value: "#a9743c", transparency: "opaque", texture: "wood-dark" } }], doc()).doc;
    expect(withTexture.colors.id1!.texture).toBe("wood-dark");
    const plain = runCommands([{ command: "color.create", args: { name: "Eiche", value: "#a9743c", transparency: "opaque" } }], doc()).doc;
    expect(plain.colors.id1!.texture).toBeNull();
  });

  it("rejects an unknown texture and names the valid ones", () => {
    const error = failure(() => runCommands([{ command: "color.create", args: { name: "Eiche", value: "#a9743c", transparency: "opaque", texture: "marble" } }], doc()));
    expect(error.code).toBe("invalid_input");
    expect(error.path).toMatch(/args\.texture$/);
    expect(error.validValues).toEqual([...textureKeys]);
  });
});

describe("color.update with a texture", () => {
  it("sets a texture and takes it away again", () => {
    const set = update({ texture: "veneer" });
    expect(set.colors.c1!.texture).toBe("veneer");
    const cleared = update({ clearTexture: true }, set);
    expect(cleared.colors.c1!.texture).toBeNull();
  });

  it("refuses an unknown texture, texture with clearTexture, and counts both as a change", () => {
    expect(failure(() => update({ texture: "marble" })).validValues).toEqual([...textureKeys]);
    expect(failure(() => update({ texture: "veneer", clearTexture: true })).path).toMatch(/args\.clearTexture$/);
    expect(failure(() => update({})).code).toBe("invalid_input");
    expect(update({ clearTexture: true }).colors.c1!.texture).toBeNull();
  });

  it("tells an agent the valid textures in the schema of both commands (FR-019)", () => {
    for (const name of ["color.create", "color.update"]) {
      const def = colorCommands.find((c) => c.name === name)!;
      const schema = (def.input as { properties: Record<string, { enum?: string[]; description: string }> }).properties.texture!;
      expect(schema.enum).toEqual([...textureKeys]);
      for (const key of textureKeys) expect(schema.description).toContain(key);
    }
  });
});

describe("a color change raises the revision of the catalog parts that have the color (FR-016)", () => {
  it("raises it for a new value, a new transparency and a new texture", () => {
    expect(revisions(update({ value: "#123456" }))).toEqual([2, 1, 1]);
    expect(revisions(update({ transparency: "clear" }))).toEqual([2, 1, 1]);
    expect(revisions(update({ texture: "plywood" }))).toEqual([2, 1, 1]);
  });

  it("raises it once when several things change together", () => {
    expect(revisions(update({ value: "#123456", transparency: "clear", texture: "plywood" }))).toEqual([2, 1, 1]);
  });

  it("does not raise it for the name, or for a value that stays the same", () => {
    expect(revisions(update({ name: "Naturholz" }))).toEqual([1, 1, 1]);
    expect(revisions(update({ value: "#D9B27C" }))).toEqual([1, 1, 1]);
    expect(revisions(update({ transparency: "opaque" }))).toEqual([1, 1, 1]);
    expect(revisions(update({ clearTexture: true }))).toEqual([1, 1, 1]);
  });

  it("reaches the parts whose variant has the color only through its material", () => {
    const out = runCommands([{ command: "color.update", args: { id: "c2", value: "#000001" } }], doc()).doc;
    expect(revisions(out)).toEqual([1, 2, 1]);
  });
});

describe("material.update with another color", () => {
  it("raises the revision of the parts whose variants take the color of the material", () => {
    const out = runCommands([{ command: "material.update", args: { id: "m2", color: "c3" } }], doc()).doc;
    expect(revisions(out)).toEqual([1, 2, 1]);
  });

  it("leaves variants that name their own color alone, and a color that stays the same", () => {
    const own = runCommands([{ command: "material.update", args: { id: "m1", color: "c2" } }], doc()).doc;
    expect(revisions(own)).toEqual([1, 1, 1]);
    const same = runCommands([{ command: "material.update", args: { id: "m2", color: "c2" } }], doc()).doc;
    expect(revisions(same)).toEqual([1, 1, 1]);
  });
});
