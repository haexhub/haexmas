import { beforeEach, describe, expect, it } from "vitest";
import { toolFixture } from "~~/tests/helpers/toolDeps";

let t: Awaited<ReturnType<typeof toolFixture>>;
let project: string;
let layer: string;
let part: string;

beforeEach(async () => {
  t = await toolFixture();
  const out = await t.apply([
    { command: "catalog.seed_defaults" },
    { command: "project.create", args: { name: "Haus", bounds: { width: 300, height: 200 } } },
    { command: "layer.create", args: { project: { ref: "#1.ids[0]" }, name: "Hinten" } },
    { command: "catalog.create_part", args: { name: "Wand", shape: { kind: "rect", width: 40, height: 30 }, variant: { material: "default-material-sperrholz" } } },
  ]);
  project = out.results[1].ids[0];
  layer = out.results[2].ids[0];
  const placed = await t.apply([{ command: "part.place", args: { project, item: out.results[3].ids[0], layer, place: { x: 100, y: 0 } } }], { project });
  part = placed.results[0].ids[0];
});

describe("undo_redo", () => {
  it("undoes and redoes steps and says which, by whom, and what is left", async () => {
    await t.apply([{ command: "part.update", args: { id: part, name: "Neu" } }], { project });
    const undone = await t.call("undo_redo", { project, action: "undo" });
    expect(undone).toMatchObject({ ok: true, canUndo: true, canRedo: true });
    expect(undone.applied).toEqual([expect.objectContaining({ seq: 2, author: { kind: "agent", name: "Claude" }, brief: "Test" })]);
    expect(t.store.doc.parts[part]!.name).toBe("Wand");
    const redone = await t.call("undo_redo", { project, action: "redo" });
    expect(redone.canRedo).toBe(false);
    expect(t.store.doc.parts[part]!.name).toBe("Neu");
  });

  it("also takes back the user's steps (FR-048)", async () => {
    await t.runner.run({ actor: { kind: "user", name: "" }, scope: project, commands: [{ command: "part.update", args: { id: part, name: "Vom Nutzer" } }] });
    const out = await t.call("undo_redo", { project, action: "undo" });
    expect(out.applied[0].author.kind).toBe("user");
    expect(t.store.doc.parts[part]!.name).toBe("Wand");
  });

  it("undoes several steps at once and says when there is nothing to undo", async () => {
    await t.apply([{ command: "part.update", args: { id: part, name: "Neu" } }], { project });
    expect((await t.call("undo_redo", { project, action: "undo", steps: 2 })).applied).toHaveLength(2);
    const none = await t.call("undo_redo", { project, action: "undo", steps: 5 });
    expect(none.applied).toEqual([]);
    expect(none.summary).toBe("Nothing to undo.");
  });

  it("checks action and steps", async () => {
    expect((await t.call("undo_redo", { project, action: "back" })).error).toMatchObject({ path: "action", validValues: ["undo", "redo"] });
    expect((await t.call("undo_redo", { project, action: "undo", steps: 21 })).error.path).toBe("steps");
    expect((await t.call("undo_redo", { project, action: "undo", steps: 1.5 })).error.path).toBe("steps");
  });
});

describe("delete_items", () => {
  const del = (items: unknown[], options?: Record<string, unknown>) => t.call("delete_items", { agent: "Claude", brief: "Aufräumen", items, ...(options ? { options } : {}) });

  it("deletes a part and records one step by the agent", async () => {
    const out = await del([{ kind: "part", id: part }]);
    expect(out).toMatchObject({ ok: true });
    expect(t.store.doc.parts[part]).toBeUndefined();
    const steps = await t.history.list(project);
    expect(steps[steps.length - 1]).toMatchObject({ authorKind: "agent", brief: "Aufräumen" });
  });

  it("fails with conflict naming the parts on a layer, and the options resolve it", async () => {
    const blocked = await del([{ kind: "layer", id: layer }]);
    expect(blocked.error.code).toBe("conflict");
    expect(blocked.error.message).toContain("Wand");
    expect(t.store.doc.layers[layer]).toBeDefined();
    expect((await del([{ kind: "layer", id: layer }], { deleteParts: true })).ok).toBe(true);
    expect(t.store.doc.layers[layer]).toBeUndefined();
    expect(Object.keys(t.store.doc.parts)).toEqual([]);
  });

  it("refuses a locked part", async () => {
    await t.runner.run({ actor: { kind: "user", name: "" }, scope: project, commands: [{ command: "part.lock", args: { ids: [part], locked: true } }] });
    expect((await del([{ kind: "part", id: part }])).error.code).toBe("locked");
    expect(t.store.doc.parts[part]).toBeDefined();
  });

  it("deletes a project, notes that its history goes, and the deletion can be undone from the catalog history", async () => {
    const out = await del([{ kind: "project", id: project }]);
    expect(out.ok).toBe(true);
    expect(out.note).toContain("history");
    expect(t.store.doc.projects[project]).toBeUndefined();
    await t.runner.run({ actor: { kind: "user", name: "" }, scope: "catalog", commands: [{ command: "history.undo" }] });
    expect(t.store.doc.projects[project]).toBeDefined();
  });

  it("deletes catalog things without a project", async () => {
    const item = Object.keys(t.store.doc.catalogItems)[0]!;
    expect((await del([{ kind: "catalog_item", id: item }])).ok).toBe(true);
    expect(t.store.doc.catalogItems[item]).toBeUndefined();
  });

  it("checks kind, id, options and the project of the items", async () => {
    expect((await del([{ kind: "baum", id: "x" }])).error).toMatchObject({ path: "items[0].kind" });
    expect((await del([{ kind: "part" }])).error.path).toBe("items[0].id");
    expect((await del([])).error.path).toBe("items");
    expect((await del([{ kind: "part", id: part }], { deleteParts: true })).error.path).toBe("options.deleteParts");
    expect((await del([{ kind: "object", id: "o" }])).error.message).toContain("There is no object");
    const other = await t.apply([{ command: "project.create", args: { name: "Zwei" } }]);
    const second = other.results[0].ids[0];
    expect((await del([{ kind: "project", id: project }, { kind: "project", id: second }])).error.path).toBe("items");
  });

  it("needs agent and brief", async () => {
    expect((await t.call("delete_items", { items: [{ kind: "part", id: part }] })).error.path).toBe("agent");
  });

  it("removes a template instance, keeping or deleting its parts", async () => {
    const made = await t.apply([{ command: "template.instantiate", args: { project, template: "schwibbogen" } }], { project });
    const instance = made.results[0].ids[0];
    const out = await del([{ kind: "template_instance", id: instance }], { detachParts: true });
    expect(out.ok, JSON.stringify(out)).toBe(true);
    expect(t.store.doc.templateInstances[instance]).toBeUndefined();
    expect(Object.values(t.store.doc.parts).some((p) => p.name === "Bogenlage 1")).toBe(true);
  });
});
