import { describe, expect, it } from "vitest";
import { runCommands } from "~~/tests/helpers/batch";
import { FIXTURE_PROJECT, loadProject } from "~~/tests/helpers/loadProject";
import { readProject } from "./projectView";
import { MAX_THICKNESS, isThickness, partThickness } from "./thickness";

describe("partThickness", () => {
  it("is the own thickness, else the one of the layer, else nothing", () => {
    expect(partThickness({ ownThickness: 2 }, { thickness: 4 })).toBe(2);
    expect(partThickness({ ownThickness: null }, { thickness: 4 })).toBe(4);
    expect(partThickness({ ownThickness: null }, undefined)).toBeNull();
  });

  it("takes only a thickness above 0 and up to the largest", () => {
    expect([0, -1, NaN, Infinity, MAX_THICKNESS + 1].map(isThickness)).toEqual([false, false, false, false, false]);
    expect([0.1, 4, MAX_THICKNESS].map(isThickness)).toEqual([true, true, true]);
  });
});

describe("three materials in layers of 3, 4 and 6 mm (SC-011)", () => {
  const view = () => readProject(loadProject("three-materials"), FIXTURE_PROJECT);

  it("puts the layers at 0, 3 and 7 mm and the whole depth at 13 mm", () => {
    const { layers, totalDepth } = view();
    expect(layers.map((l) => l.depth)).toEqual([{ start: 0, end: 3 }, { start: 3, end: 7 }, { start: 7, end: 13 }]);
    expect(totalDepth).toBe(13);
  });

  it("gives every part the thickness of its layer", () => {
    const { parts } = view();
    expect(parts.map((p) => [p.id, p.depth])).toEqual([["acrylic", { back: 3, front: 7 }], ["felt", { back: 7, front: 13 }], ["ply", { back: 0, front: 3 }]]);
  });

  it("moves the layers behind when a layer gets thicker, and the parts without a thickness of their own with it", () => {
    const doc = loadProject("three-materials");
    const out = runCommands([{ command: "layer.update", args: { id: "mid", thickness: 5 } }], doc);
    const after = readProject(out.doc, FIXTURE_PROJECT);
    expect(after.totalDepth).toBe(14);
    expect(after.parts.find((p) => p.id === "acrylic")?.depth).toEqual({ back: 3, front: 8 });
    expect(after.parts.find((p) => p.id === "felt")?.depth).toEqual({ back: 8, front: 14 });
  });

  it("leaves a part with a thickness of its own at it", () => {
    const doc = loadProject("three-materials");
    const out = runCommands([{ command: "part.update", args: { id: "acrylic", ownThickness: 2 } }, { command: "layer.update", args: { id: "mid", thickness: 5 } }], doc);
    const after = readProject(out.doc, FIXTURE_PROJECT);
    expect(after.parts.find((p) => p.id === "acrylic")?.depth).toEqual({ back: 3, front: 5 });
    expect(after.totalDepth).toBe(14);
  });
});

describe("a thickness the design does not accept", () => {
  it.each([
    ["layer.update", { id: "mid", thickness: 0 }, "args.thickness"],
    ["layer.update", { id: "mid", thickness: 101 }, "args.thickness"],
    ["part.update", { id: "ply", ownThickness: -1 }, "args.ownThickness"],
    ["material.update", { id: "m-felt", defaultThickness: 0 }, "args.defaultThickness"],
  ])("is refused by %s with the valid range", (command, args, path) => {
    expect(() => runCommands([{ command, args }], loadProject("three-materials"))).toThrow(expect.objectContaining({ code: "invalid_input", message: expect.stringContaining("greater than 0 and at most 100 mm") }));
    try {
      runCommands([{ command, args }], loadProject("three-materials"));
    } catch (error) {
      expect((error as { path: string }).path).toContain(path);
    }
  });
});
