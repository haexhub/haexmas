import { describe, expect, it } from "vitest";
import { layer, part, project } from "~~/tests/helpers/builders";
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

/** Project p1 with layers back (0), middle (1), front (2) and two parts on middle. */
const doc = (): Doc => {
  const d = emptyDoc();
  d.projects.p1 = project();
  d.layers.back = layer({ id: "back", position: 0 });
  d.layers.middle = layer({ id: "middle", position: 1 });
  d.layers.front = layer({ id: "front", position: 2 });
  d.parts.a = part({ id: "a", layerId: "middle" });
  d.parts.b = part({ id: "b", layerId: "middle" });
  return d;
};

const positions = (d: Doc) =>
  Object.values(d.layers)
    .sort((x, y) => x.position - y.position)
    .map((l) => `${l.id}:${l.position}`);

describe("layer.create", () => {
  it("puts the new layer in front with 4 mm and no gap by default", () => {
    const out = runCommands([{ command: "layer.create", args: { project: "p1", name: "Ganz vorn" } }], doc());
    expect(out.doc.layers.id1).toEqual({
      id: "id1",
      projectId: "p1",
      name: "Ganz vorn",
      position: 3,
      thickness: 4,
      gap: 0,
      visible: true,
    });
  });

  it("inserts at a position and renumbers the others", () => {
    const out = runCommands([{ command: "layer.create", args: { project: "p1", name: "Neu", position: 1, thickness: 3, gap: 1.5 } }], doc());
    expect(positions(out.doc)).toEqual(["back:0", "id1:1", "middle:2", "front:3"]);
    expect(out.doc.layers.id1).toMatchObject({ thickness: 3, gap: 1.5 });
  });

  it("rejects thickness 0, negative gap, empty name and an out-of-range position", () => {
    const run = (args: Record<string, unknown>) =>
      failure(() => runCommands([{ command: "layer.create", args: { project: "p1", name: "N", ...args } }], doc()));
    expect(run({ thickness: 0 }).path).toBe("commands[0].args.thickness");
    expect(run({ gap: -1 }).path).toBe("commands[0].args.gap");
    expect(run({ name: " " }).path).toBe("commands[0].args.name");
    expect(run({ position: 9 }).path).toBe("commands[0].args.position");
  });

  it("another command of the same batch can refer to the new layer", () => {
    const out = runCommands(
      [
        { command: "layer.create", args: { project: "p1", name: "Neu" } },
        { command: "layer.update", args: { id: { ref: "#0.ids[0]" }, thickness: 6 } },
      ],
      doc(),
    );
    expect(out.doc.layers.id1!.thickness).toBe(6);
  });
});

describe("layer.update", () => {
  it("changes the given fields only", () => {
    const out = runCommands([{ command: "layer.update", args: { id: "middle", name: "Mitte", visible: false, gap: 2 } }], doc());
    expect(out.doc.layers.middle).toMatchObject({ name: "Mitte", visible: false, gap: 2, thickness: 4 });
  });

  it("needs at least one field and validates values", () => {
    expect(failure(() => runCommands([{ command: "layer.update", args: { id: "middle" } }], doc())).code).toBe("invalid_input");
    expect(failure(() => runCommands([{ command: "layer.update", args: { id: "middle", thickness: -2 } }], doc())).path).toBe(
      "commands[0].args.thickness",
    );
    expect(failure(() => runCommands([{ command: "layer.update", args: { id: "nope", gap: 1 } }], doc())).code).toBe("not_found");
  });
});

describe("layer.reorder", () => {
  it("numbers the layers in the given order", () => {
    const out = runCommands([{ command: "layer.reorder", args: { project: "p1", order: ["front", "back", "middle"] } }], doc());
    expect(positions(out.doc)).toEqual(["front:0", "back:1", "middle:2"]);
  });

  it("names unknown and missing ids and lists the valid ones", () => {
    const error = failure(() => runCommands([{ command: "layer.reorder", args: { project: "p1", order: ["front", "x"] } }], doc()));
    expect(error.code).toBe("invalid_input");
    expect(error.message).toContain("unknown: x");
    expect(error.message).toContain("missing: back, middle");
    expect(error.validValues).toEqual(["back", "middle", "front"]);
  });

  it("refuses a layer listed twice", () => {
    expect(
      failure(() => runCommands([{ command: "layer.reorder", args: { project: "p1", order: ["front", "front", "back", "middle"] } }], doc())).code,
    ).toBe("invalid_input");
  });
});

describe("layer.delete", () => {
  const del = (args: Record<string, unknown>, d: Doc = doc()) =>
    runCommands([{ command: "layer.delete", args }], d, user, true);

  it("deletes an empty layer and closes the gap in the numbering", () => {
    const out = del({ id: "back" });
    expect(positions(out.doc)).toEqual(["middle:0", "front:1"]);
  });

  it("fails with conflict and names the parts while a layer still holds parts", () => {
    const error = failure(() => del({ id: "middle" }));
    expect(error.code).toBe("conflict");
    expect(error.message).toContain("Teil (a), Teil (b)");
    expect(error.validValues).toEqual(["deleteParts", "moveToLayer"]);
  });

  it("deleteParts removes the parts with the layer", () => {
    const out = del({ id: "middle", deleteParts: true });
    expect(out.doc.parts).toEqual({});
    expect(out.doc.layers.middle).toBeUndefined();
  });

  it("moveToLayer hands the parts to the other layer", () => {
    const out = del({ id: "middle", moveToLayer: "front" });
    expect(out.doc.parts.a!.layerId).toBe("front");
    expect(out.doc.parts.b!.layerId).toBe("front");
    expect(out.results[0]!.summary).toContain("2 parts moved");
  });

  it("refuses both options, the same layer and a layer of another project", () => {
    expect(failure(() => del({ id: "middle", deleteParts: true, moveToLayer: "front" })).code).toBe("invalid_input");
    expect(failure(() => del({ id: "middle", moveToLayer: "middle" })).path).toBe("commands[0].args.moveToLayer");
    const other = doc();
    other.layers.alien = layer({ id: "alien", projectId: "p2" });
    expect(failure(() => del({ id: "middle", moveToLayer: "alien" }, other)).code).toBe("invalid_input");
  });

  it("is destructive: an agent cannot run it through apply_commands", () => {
    const error = failure(() =>
      runCommands([{ command: "layer.delete", args: { id: "back" } }], doc(), { kind: "agent", name: "Claude" }),
    );
    expect(error.code).toBe("needs_destructive");
  });

  it("a locked part on the layer stops an agent that deletes the parts", () => {
    const locked = doc();
    locked.parts.a = part({ id: "a", layerId: "middle", locked: true });
    const error = failure(() =>
      runCommands([{ command: "layer.delete", args: { id: "middle", deleteParts: true } }], locked, { kind: "agent", name: "Claude" }, true),
    );
    expect(error.code).toBe("locked");
  });
});
