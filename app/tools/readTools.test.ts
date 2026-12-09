import { beforeEach, describe, expect, it } from "vitest";
import { toolFixture } from "~~/tests/helpers/toolDeps";

let t: Awaited<ReturnType<typeof toolFixture>>;
let project: string;
let layer: string;

beforeEach(async () => {
  t = await toolFixture();
  const out = await t.apply([
    { command: "catalog.seed_defaults" },
    { command: "project.create", args: { name: "Haus", bounds: { width: 300, height: 200 } } },
    { command: "layer.create", args: { project: { ref: "#1.ids[0]" }, name: "Hinten" } },
    { command: "catalog.create_part", args: { name: "Wand", tags: ["Haus"], shape: { kind: "rect", width: 40, height: 30 }, variant: { material: "default-material-sperrholz" } } },
  ]);
  project = out.results[1].ids[0];
  layer = out.results[2].ids[0];
  const item = out.results[3].ids[0];
  await t.apply([{ command: "part.place", args: { project, item, layer, place: { x: 100, y: 0 } } }], { project });
});

describe("list_projects", () => {
  it("lists the projects with counters, from the database", async () => {
    const out = await t.call("list_projects");
    expect(out.projects).toEqual([{ id: project, name: "Haus", updatedAt: expect.any(String), parts: 1, layers: 1, materials: 1 }]);
  });

  it("does not load a document", async () => {
    const fresh = await toolFixture();
    await fresh.runner.run({ actor: { kind: "user", name: "" }, commands: [{ command: "project.create", args: { name: "A" } }] });
    fresh.store.doc = { ...fresh.store.doc, projects: {} };
    expect((await fresh.call("list_projects")).projects).toHaveLength(1);
    expect(Object.keys(fresh.store.doc.projects)).toEqual([]);
  });
});

describe("read_project", () => {
  it("answers for the only open project without a name", async () => {
    const out = await t.call("read_project", {});
    expect(out).toMatchObject({ ok: true, project: { id: project, name: "Haus" }, depth: "overview" });
    expect(out.parts).toHaveLength(1);
    expect(JSON.stringify(out)).not.toContain("points");
  });

  it("gives contours with full and loads a project nobody opened", async () => {
    t.store.unloadProject(project);
    const out = await t.call("read_project", { project, depth: "full" });
    expect(out.parts[0].contour.rings).toHaveLength(1);
  });

  it("names an unknown project", async () => {
    expect(await t.call("read_project", { project: "nope" })).toMatchObject({ ok: false, error: { code: "not_found", path: "project" } });
  });
});

describe("search_catalog", () => {
  it("finds the part by name or tag and answers without contour points in the list", async () => {
    const out = await t.call("search_catalog", { query: "wand" });
    expect(out.items.map((i: { name: string }) => i.name)).toEqual(["Wand"]);
    expect(JSON.stringify(out)).not.toContain("points");
    expect((await t.call("search_catalog", { tags: ["Haus"] })).total).toBe(1);
    expect((await t.call("search_catalog", { tags: ["Baum"] })).items).toEqual([]);
  });
});

describe("get_preview", () => {
  it("gives the front view as SVG with bounds and boxes", async () => {
    const out = await t.call("get_preview", {});
    expect(out.svg).toContain("<svg");
    expect(out.bounds).toEqual({ x: 0, y: 0, width: 300, height: 200 });
    expect(out.items).toHaveLength(1);
    expect(out.simplifiedTo).toBe(0);
  });

  it("names the layer it does not know, with the valid ones", async () => {
    const out = await t.call("get_preview", { layers: ["x"] });
    expect(out.error).toMatchObject({ code: "not_found", path: "layers[0]", validValues: [layer] });
  });
});

describe("run_checks", () => {
  it("answers an empty list and says that the checks are not there yet", async () => {
    const out = await t.call("run_checks", {});
    expect(out.findings).toEqual([]);
    expect(out.note).toContain("not available");
  });
});

describe("describe_commands", () => {
  it("gives the commands, templates, placement forms and limits", async () => {
    const out = await t.call("describe_commands", {});
    expect(out.commands.length).toBeGreaterThan(30);
    expect(out.templates[0].id).toBe("schwibbogen");
    expect(out.limits).toEqual({ maxCommandsPerCall: 200, maxAnswerBytes: 65536 });
    expect(out.commands.map((c: { name: string }) => c.name)).not.toContain("part.lock");
  });

  it("limits to names and names the valid ones", async () => {
    expect((await t.call("describe_commands", { names: ["part.place"] })).commands).toHaveLength(1);
    expect((await t.call("describe_commands", { names: ["x.y"] })).error).toMatchObject({ code: "invalid_input", path: "names[0]" });
  });
});

describe("answers over 64 KiB", () => {
  it("become too_large with a hint", async () => {
    const parts = Array.from({ length: 400 }, (_, i) => ({ command: "part.place", args: { project, item: Object.keys(t.store.doc.catalogItems)[0], layer, place: { x: i, y: 0 }, name: `Ein Teil mit einem recht langen Namen Nummer ${i}` } }));
    expect((await t.apply(parts.slice(0, 200), { project })).ok).toBe(true);
    expect((await t.apply(parts.slice(200), { project })).ok).toBe(true);
    const out = await t.call("read_project", { project });
    expect(out.error).toMatchObject({ code: "too_large" });
    const page = await t.call("read_project", { project, limit: 50 });
    expect(page.ok).toBe(true);
    expect(page.parts).toHaveLength(50);
    expect(page.nextOffset).toBe(50);
  });
});
