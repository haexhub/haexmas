import { describe, expect, it } from "vitest";
import { toolFixture } from "~~/tests/helpers/toolDeps";
import { listProjects } from "./projectList";

describe("listProjects (US7)", () => {
  it("counts parts, layers and distinct materials per project, and lists a project without parts with zeros", async () => {
    const t = await toolFixture();
    const out = await t.apply([
      { command: "catalog.seed_defaults" },
      { command: "project.create", args: { name: "Leer" } },
      { command: "project.create", args: { name: "Haus" } },
      { command: "layer.create", args: { project: { ref: "#2.ids[0]" }, name: "Hinten" } },
      { command: "layer.create", args: { project: { ref: "#2.ids[0]" }, name: "Vorn" } },
      { command: "catalog.create_part", args: { name: "Holz", shape: { kind: "rect", width: 10, height: 10 }, variant: { material: "default-material-sperrholz" } } },
      { command: "catalog.create_part", args: { name: "Acryl", shape: { kind: "rect", width: 10, height: 10 }, variant: { material: "default-material-acryl-klar" } } },
    ]);
    const [leer, haus] = [out.results[1].ids[0], out.results[2].ids[0]];
    const [layer, wood, acrylic] = [out.results[3].ids[0], out.results[5].ids[0], out.results[6].ids[0]];
    const place = (item: string, x: number) => ({ command: "part.place", args: { project: haus, item, layer, place: { x, y: 0 } } });
    await t.apply([place(wood, 20), place(wood, 40), place(acrylic, 60)], { project: haus });

    const list = await listProjects(t.store.storage);
    expect(list.find((p) => p.id === haus)).toMatchObject({ name: "Haus", parts: 3, layers: 2, materials: 2 });
    expect(list.find((p) => p.id === leer)).toMatchObject({ name: "Leer", parts: 0, layers: 0, materials: 0 });
  });
});
