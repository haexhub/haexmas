import { beforeEach, describe, expect, it } from "vitest";
import { toolFixture } from "~~/tests/helpers/toolDeps";

let t: Awaited<ReturnType<typeof toolFixture>>;
let project: string;
let layer: string;
let plate: string;

beforeEach(async () => {
  t = await toolFixture();
  const out = await t.apply([
    { command: "catalog.seed_defaults" },
    { command: "color.create", args: { name: "Eisblau", value: "#cfe8f3", transparency: "clear" } },
    { command: "material.create", args: { name: "Acryl Eis", kind: "Acryl", color: { ref: "#1.ids[0]" }, defaultThickness: 3, sheet: { width: 600, height: 300 }, minWeb: 2 } },
    { command: "project.create", args: { name: "Haus", bounds: { width: 300, height: 200 } } },
    { command: "layer.create", args: { project: { ref: "#3.ids[0]" }, name: "Hinten" } },
    { command: "catalog.create_part", args: { name: "Wand", shape: { kind: "rect", width: 40, height: 30 }, variant: { material: "default-material-sperrholz" } } },
  ]);
  project = out.results[3].ids[0];
  layer = out.results[4].ids[0];
  plate = out.results[5].ids[0];
});

describe("search_catalog: the materials (US6)", () => {
  it("lists every material with kind, color, transparency, thickness, sheet format and minimum web", async () => {
    const out = await t.call("search_catalog", {});
    const acrylic = out.materials.find((m: { name: string }) => m.name === "Acryl Eis");
    expect(acrylic).toMatchObject({
      kind: "Acryl",
      color: { name: "Eisblau", value: "#cfe8f3" },
      transparency: "clear",
      defaultThickness: 3,
      sheet: { width: 600, height: 300 },
      minWeb: 2,
      variants: 0,
      parts: 0,
    });
    expect(out.materials.length).toBeGreaterThan(2);
  });

  it("gives a material without sheet format or own minimum web as null", async () => {
    const plywood = (await t.call("search_catalog", {})).materials.find((m: { id: string }) => m.id === "default-material-sperrholz");
    expect(plywood).toMatchObject({ sheet: null, minWeb: null, variants: 1, parts: 0 });
  });

  it("counts the variants and the parts that use a material, in projects that are not open too", async () => {
    await t.apply([{ command: "part.place", args: { project, item: plate, layer, place: { x: 100, y: 0 } } }, { command: "part.place", args: { project, item: plate, layer, place: { x: 200, y: 0 } } }], { project });
    const first = (await t.call("search_catalog", {})).materials.find((m: { id: string }) => m.id === "default-material-sperrholz");
    expect(first).toMatchObject({ variants: 1, parts: 2 });

    t.store.unloadProject(project);
    const again = (await t.call("search_catalog", {})).materials.find((m: { id: string }) => m.id === "default-material-sperrholz");
    expect(again.parts).toBe(2);
  });

  it("answers the materials next to the items, and in the same call as a filter", async () => {
    const out = await t.call("search_catalog", { material: "Acryl Eis" });
    expect(out.items).toEqual([]);
    expect(out.materials.length).toBeGreaterThan(2);
  });
});

describe("search_catalog: the colors of a variant", () => {
  it("lists all colors of the variants of a part and finds the part by any of them", async () => {
    const variant = (await t.call("search_catalog", { ids: [plate] })).items[0].variants[0].id;
    await t.apply([
      { command: "variant.update", args: { id: variant, colors: ["default-color-natur", "default-color-weiss"] } },
    ]);
    const full = (await t.call("search_catalog", { ids: [plate] })).items[0];
    expect(full.variants[0].colors.map((c: { id: string }) => c.id)).toEqual(["default-color-natur", "default-color-weiss"]);
    expect((await t.call("search_catalog", { color: "default-color-weiss" })).items.map((i: { id: string }) => i.id)).toContain(plate);
  });
});
