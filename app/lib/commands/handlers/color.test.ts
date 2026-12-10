import { describe, expect, it } from "vitest";
import { catalogItem, color, material, variant } from "~~/tests/helpers/builders";
import { runCommands, user } from "~~/tests/helpers/batch";
import { emptyDoc, type Doc } from "~/lib/document/types";
import { CommandError } from "../errors";

const failure = (fn: () => unknown): CommandError => {
  try {
    fn();
  } catch (error) {
    if (error instanceof CommandError) return error;
    throw error;
  }
  throw new Error("expected a CommandError");
};

const doc = (): Doc => {
  const d = emptyDoc();
  d.colors.c1 = color();
  return d;
};

describe("color.create", () => {
  it("creates a color and writes the value in lower case", () => {
    const out = runCommands([{ command: "color.create", args: { name: "Tannengrün", value: "#2E6B3A", transparency: "opaque" } }], doc());
    expect(out.doc.colors.id1).toEqual({ id: "id1", name: "Tannengrün", value: "#2e6b3a", transparency: "opaque", texture: null });
  });

  it("rejects a name that exists ignoring case, naming the existing one", () => {
    const error = failure(() => runCommands([{ command: "color.create", args: { name: "NATUR", value: "#000000", transparency: "opaque" } }], doc()));
    expect(error.code).toBe("invalid_input");
    expect(error.validValues).toEqual(["Natur"]);
  });

  it("rejects an empty name, a bad value and an unknown transparency", () => {
    const run = (args: Record<string, unknown>) =>
      failure(() => runCommands([{ command: "color.create", args: { name: "X", value: "#112233", transparency: "opaque", ...args } }], doc()));
    expect(run({ name: " " }).path).toBe("commands[0].args.name");
    expect(run({ value: "grün" }).path).toBe("commands[0].args.value");
    expect(run({ value: "#12345" }).code).toBe("invalid_input");
    expect(run({ transparency: "foggy" }).validValues).toEqual(["opaque", "translucent", "clear"]);
  });
});

describe("color.update", () => {
  it("changes the given fields; the same name stays allowed for the color itself", () => {
    const out = runCommands([{ command: "color.update", args: { id: "c1", name: "natur", transparency: "translucent" } }], doc());
    expect(out.doc.colors.c1).toMatchObject({ name: "natur", transparency: "translucent", value: "#d9b27c" });
  });

  it("refuses a name another color has and an empty change", () => {
    const two = doc();
    two.colors.c2 = color({ id: "c2", name: "Grün" });
    expect(failure(() => runCommands([{ command: "color.update", args: { id: "c1", name: "grün" } }], two)).code).toBe("invalid_input");
    expect(failure(() => runCommands([{ command: "color.update", args: { id: "c1" } }], two)).code).toBe("invalid_input");
    expect(failure(() => runCommands([{ command: "color.update", args: { id: "zz", name: "A" } }], two)).code).toBe("not_found");
  });
});

describe("color.delete", () => {
  const del = (d: Doc) => runCommands([{ command: "color.delete", args: { id: "c1" } }], d, user, true);

  it("deletes an unused color", () => {
    expect(del(doc()).doc.colors).toEqual({});
  });

  it("fails with conflict and lists the materials and variants that use it", () => {
    const used = doc();
    used.materials.m1 = material();
    used.catalogItems.i1 = catalogItem();
    used.catalogVariants.v1 = variant({ colorId: "c1" });
    const error = failure(() => del(used));
    expect(error.code).toBe("conflict");
    expect(error.message).toContain("material m1");
    expect(error.message).toContain("variant v1");
  });
  it("also fails for a color in a variant's list, and for one a catalog object holds", () => {
    const listed = doc();
    listed.catalogVariants.v1 = variant();
    listed.catalogVariantColors["v1:c1"] = { id: "v1:c1", variantId: "v1", colorId: "c1", position: 0 };
    const inList = failure(() => del(listed));
    expect(inList.code).toBe("conflict");
    expect(inList.message).toContain("variant v1");

    const held = doc();
    held.catalogObjectMembers.x1 = {
      id: "x1", objectId: "o1", itemId: "i1", variantId: "v1", dx: 0, dy: 0, rotation: 0, scaleX: 1, scaleY: 1, mirror: false,
      layerOffset: 0, depthOffset: 0, ownThickness: null, colorId: "c1",
    };
    expect(failure(() => del(held)).message).toContain("object o1");
  });
});
