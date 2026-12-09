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
  d.materials.m1 = material();
  return d;
};

const create = (args: Record<string, unknown>) =>
  runCommands(
    [{ command: "material.create", args: { name: "Acryl", kind: "Acryl", color: "c1", defaultThickness: 3, ...args } }],
    doc(),
  );

describe("material.create", () => {
  it("creates a material without sheet format and own web width", () => {
    expect(create({}).doc.materials.id1).toEqual({
      id: "id1",
      name: "Acryl",
      kind: "Acryl",
      colorId: "c1",
      defaultThickness: 3,
      sheetWidth: null,
      sheetHeight: null,
      minWeb: null,
    });
  });

  it("takes sheet format and minimum web", () => {
    expect(create({ sheet: { width: 600, height: 300 }, minWeb: 2 }).doc.materials.id1).toMatchObject({
      sheetWidth: 600,
      sheetHeight: 300,
      minWeb: 2,
    });
  });

  it("rejects thickness 0, a sheet with a zero side, a web of 0 and an unknown color", () => {
    const run = (args: Record<string, unknown>) => failure(() => create(args));
    expect(run({ defaultThickness: 0 }).path).toBe("commands[0].args.defaultThickness");
    expect(run({ sheet: { width: 600, height: 0 } }).path).toBe("commands[0].args.sheet.height");
    expect(run({ minWeb: 0 }).path).toBe("commands[0].args.minWeb");
    expect(run({ color: "zz" }).code).toBe("not_found");
    expect(run({ name: "" }).path).toBe("commands[0].args.name");
  });

  it("requires width and height together (the schema asks for both)", () => {
    expect(failure(() => create({ sheet: { width: 600 } })).code).toBe("invalid_input");
  });
});

describe("material.update", () => {
  const update = (args: Record<string, unknown>) =>
    runCommands([{ command: "material.update", args: { id: "m1", ...args } }], doc());

  it("changes fields and sets a sheet format", () => {
    expect(update({ defaultThickness: 6, sheet: { width: 500, height: 400 } }).doc.materials.m1).toMatchObject({
      defaultThickness: 6,
      sheetWidth: 500,
      sheetHeight: 400,
    });
  });

  it("removes the sheet format and the web width on request", () => {
    const withBoth = doc();
    withBoth.materials.m1 = material({ sheetWidth: 600, sheetHeight: 300, minWeb: 2 });
    const out = runCommands([{ command: "material.update", args: { id: "m1", clearSheet: true, clearMinWeb: true } }], withBoth);
    expect(out.doc.materials.m1).toMatchObject({ sheetWidth: null, sheetHeight: null, minWeb: null });
  });

  it("refuses contradictory and empty changes", () => {
    expect(failure(() => update({ sheet: { width: 1, height: 1 }, clearSheet: true })).code).toBe("invalid_input");
    expect(failure(() => update({ minWeb: 1, clearMinWeb: true })).code).toBe("invalid_input");
    expect(failure(() => update({})).code).toBe("invalid_input");
    expect(failure(() => update({ color: "zz" })).path).toBe("commands[0].args.color");
  });
});

describe("material.delete", () => {
  const del = (d: Doc) => runCommands([{ command: "material.delete", args: { id: "m1" } }], d, user, true);

  it("deletes an unused material", () => {
    expect(del(doc()).doc.materials).toEqual({});
  });

  it("fails with conflict and lists the variants that use it", () => {
    const used = doc();
    used.catalogItems.i1 = catalogItem();
    used.catalogVariants.v1 = variant({ materialId: "m1" });
    const error = failure(() => del(used));
    expect(error.code).toBe("conflict");
    expect(error.message).toContain("variant v1");
  });
});
