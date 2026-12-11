import { beforeEach, describe, expect, it } from "vitest";
import { toolFixture } from "~~/tests/helpers/toolDeps";

let t: Awaited<ReturnType<typeof toolFixture>>;
let project: string;
let item: string;
let color: string;

beforeEach(async () => {
  t = await toolFixture();
  const out = await t.apply([
    { command: "catalog.seed_defaults" },
    { command: "color.create", args: { name: "Eiche", value: "#a9743c", transparency: "opaque", texture: "wood-dark" } },
    { command: "project.create", args: { name: "Haus", bounds: { width: 300, height: 200 } } },
    { command: "layer.create", args: { project: { ref: "#2.ids[0]" }, name: "Hinten" } },
    {
      command: "catalog.create_part",
      args: { name: "Wand", shape: { kind: "rect", width: 40, height: 30 }, variant: { material: "default-material-sperrholz", colors: [{ ref: "#1.ids[0]" }] } },
    },
  ]);
  color = out.results[1].ids[0];
  project = out.results[2].ids[0];
  item = out.results[4].ids[0];
  await t.apply([{ command: "part.place", args: { project, item, layer: out.results[3].ids[0], place: { x: 100, y: 0 } } }], { project });
});

describe("textures in what the tools answer", () => {
  it("search_catalog names the texture of every color of a variant, and null for a plain color", async () => {
    await t.apply([{ command: "variant.update", args: { id: (await t.call("search_catalog", { ids: [item] })).items[0].variants[0].id, colors: [color, "default-color-natur"] } }]);
    const [found] = (await t.call("search_catalog", { ids: [item] })).items;
    expect(found.variants[0].colors).toEqual([
      expect.objectContaining({ id: color, name: "Eiche", texture: "wood-dark" }),
      expect.objectContaining({ id: "default-color-natur", texture: null }),
    ]);
  });

  it("search_catalog names the texture of the color of each material", async () => {
    await t.apply([{ command: "material.update", args: { id: "default-material-sperrholz", color } }]);
    const materials = (await t.call("search_catalog", {})).materials;
    expect(materials.find((m: { id: string }) => m.id === "default-material-sperrholz").color).toMatchObject({ name: "Eiche", texture: "wood-dark" });
    expect(materials.find((m: { id: string }) => m.id === "default-material-acryl")?.color?.texture ?? null).toBeNull();
  });

  it("read_project names the texture of the color of a part", async () => {
    const out = await t.call("read_project", { project });
    expect(out.parts[0].color).toEqual({ id: color, name: "Eiche", value: "#a9743c", texture: "wood-dark" });
  });

  it("get_preview draws the pattern and says it kept it", async () => {
    const out = await t.call("get_preview", { project });
    expect(out.textures).toBe("kept");
    expect(out.svg).toContain("<pattern");
  });

  it("describe_commands lists the valid textures in the schema of color.create and color.update", async () => {
    const out = await t.call("describe_commands", { names: ["color.create", "color.update"] });
    const text = JSON.stringify(out);
    for (const key of ["wood-light", "wood-dark", "veneer", "wood-cross", "plywood"]) expect(text).toContain(key);
  });
});
