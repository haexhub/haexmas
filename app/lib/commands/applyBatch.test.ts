import { describe, expect, it } from "vitest";
import { layer, object, part, project } from "~~/tests/helpers/builders";
import { removeRow } from "~/lib/document/rows";
import { emptyDoc, type Doc } from "~/lib/document/types";
import { applyBatch } from "./applyBatch";
import { CommandError } from "./errors";
import { CommandRegistry, type Actor } from "./registry";

const user: Actor = { kind: "user", name: "" };
const agent: Actor = { kind: "agent", name: "Claude", brief: "Test" };

let counter = 0;
const deps = { newId: () => `id${++counter}` };

const registry = new CommandRegistry()
  .register({
    name: "layer.create",
    effect: "change",
    actors: "both",
    description: { de: "Ebene anlegen", en: "Create layer" },
    input: { type: "object", required: ["project", "name"], properties: { project: { type: "string" }, name: { type: "string" } } },
    run(draft, args: { project: string; name: string }, ctx) {
      const id = ctx.newId();
      draft.layers[id] = layer({ id, projectId: args.project, name: args.name });
      return { ids: [id], summary: `layer ${args.name}` };
    },
  })
  .register({
    name: "part.move",
    effect: "change",
    actors: "both",
    description: { de: "Verschieben", en: "Move" },
    input: { type: "object", required: ["id", "x"], properties: { id: { type: "string" }, x: { type: "number" } } },
    run(draft, args: { id: string; x: number }) {
      const target = draft.parts[args.id];
      if (!target) throw new CommandError({ code: "not_found", message: `No part ${args.id}.`, path: "args.id" });
      target.x = args.x;
      return { ids: [args.id], summary: "moved" };
    },
  })
  .register({
    name: "object.move",
    effect: "change",
    actors: "both",
    description: { de: "Objekt verschieben", en: "Move object" },
    input: { type: "object", required: ["id", "x"], properties: { id: { type: "string" }, x: { type: "number" } } },
    run(draft, args: { id: string; x: number }) {
      draft.objects[args.id]!.x = args.x;
      return { ids: [args.id], summary: "moved" };
    },
  })
  .register({
    name: "part.lock",
    effect: "change",
    actors: "user",
    description: { de: "Sperren", en: "Lock" },
    input: { type: "object", required: ["id"], properties: { id: { type: "string" } } },
    run(draft, args: { id: string }) {
      draft.parts[args.id]!.locked = true;
      return { ids: [args.id], summary: "locked" };
    },
  })
  .register({
    name: "part.delete",
    effect: "destructive",
    actors: "both",
    description: { de: "Löschen", en: "Delete" },
    input: { type: "object", required: ["id"], properties: { id: { type: "string" } } },
    run(draft, args: { id: string }) {
      removeRow(draft.parts, args.id);
      return { ids: [args.id], summary: "deleted" };
    },
  });

const base = (): Doc => {
  const doc = emptyDoc();
  doc.projects.p1 = project();
  doc.layers.l1 = layer();
  doc.parts.a = part({ id: "a", name: "Tanne" });
  doc.parts.b = part({ id: "b", name: "Haus" });
  return doc;
};

const failure = (run: () => unknown): CommandError => {
  try {
    run();
  } catch (error) {
    return error as CommandError;
  }
  throw new Error("expected the batch to fail");
};

describe("applyBatch", () => {
  it("runs commands in order and returns one result per command", () => {
    const out = applyBatch(base(), registry, { actor: user, commands: [
      { command: "part.move", args: { id: "a", x: 5 } },
      { command: "part.move", args: { id: "b", x: 7 } },
    ] }, deps);
    expect(out.results.map((r) => r.ids)).toEqual([["a"], ["b"]]);
    expect(out.doc.parts.a!.x).toBe(5);
    expect(out.doc.parts.b!.x).toBe(7);
    expect(out.patches.length).toBeGreaterThan(0);
  });

  it("lets a command refer to the result of an earlier one", () => {
    const out = applyBatch(base(), registry, { actor: user, commands: [
      { command: "layer.create", args: { project: "p1", name: "Vorn" } },
      { command: "layer.create", args: { project: "p1", name: { ref: "#0.ids[0]" } } },
    ] }, deps);
    const names = Object.values(out.doc.layers).map((l) => l.name);
    expect(names).toContain("Vorn");
    expect(names).toContain(out.results[0]!.ids[0]);
  });

  it("refuses references to commands that have not run and to missing ids", () => {
    const early = failure(() => applyBatch(base(), registry, { actor: user, commands: [
      { command: "part.move", args: { id: { ref: "#0.ids[0]" }, x: 1 } },
    ] }, deps));
    expect(early).toMatchObject({ code: "invalid_input", commandIndex: 0 });
    const missing = failure(() => applyBatch(base(), registry, { actor: user, commands: [
      { command: "part.move", args: { id: "a", x: 1 } },
      { command: "part.move", args: { id: { ref: "#0.ids[3]" }, x: 1 } },
    ] }, deps));
    expect(missing.message).toMatch(/no id at position 3/);
  });

  it("changes nothing when a later command fails (all or nothing)", () => {
    const doc = base();
    const error = failure(() => applyBatch(doc, registry, { actor: user, commands: [
      { command: "part.move", args: { id: "a", x: 99 } },
      { command: "part.move", args: { id: "missing", x: 1 } },
    ] }, deps));
    expect(error).toMatchObject({ code: "not_found", commandIndex: 1, path: "commands[1].args.id" });
    expect(doc.parts.a!.x).toBe(0);
  });

  it("names cause, path and valid values for wrong input", () => {
    const error = failure(() => applyBatch(base(), registry, { actor: user, commands: [
      { command: "part.move", args: { id: "a" } },
    ] }, deps));
    expect(error).toMatchObject({ code: "invalid_input", path: "commands[0].args.x", commandIndex: 0 });
    expect(error.validValues).toEqual(["id", "x"]);
  });

  it("rejects an unknown command with the names that exist", () => {
    const error = failure(() => applyBatch(base(), registry, { actor: user, commands: [{ command: "part.explode" }] }, deps));
    expect(error).toMatchObject({ code: "unknown_command" });
    expect(error.validValues).toContain("part.move");
  });

  it("keeps user-only commands away from agents but lets the user run them", () => {
    const refused = failure(() => applyBatch(base(), registry, { actor: agent, commands: [
      { command: "part.lock", args: { id: "a" } },
    ] }, deps));
    expect(refused).toMatchObject({ code: "unknown_command" });
    const out = applyBatch(base(), registry, { actor: user, commands: [{ command: "part.lock", args: { id: "a" } }] }, deps);
    expect(out.doc.parts.a!.locked).toBe(true);
  });

  it("sends agents to delete_items for destructive commands", () => {
    const refused = failure(() => applyBatch(base(), registry, { actor: agent, commands: [
      { command: "part.delete", args: { id: "a" } },
    ] }, deps));
    expect(refused).toMatchObject({ code: "needs_destructive" });
    const allowed = applyBatch(base(), registry, { actor: agent, allowDestructive: true, commands: [
      { command: "part.delete", args: { id: "a" } },
    ] }, deps);
    expect(allowed.doc.parts.a).toBeUndefined();
    const byUser = applyBatch(base(), registry, { actor: user, commands: [{ command: "part.delete", args: { id: "a" } }] }, deps);
    expect(byUser.doc.parts.a).toBeUndefined();
  });

  describe("locks", () => {
    const locked = (): Doc => {
      const doc = base();
      doc.parts.a!.locked = true;
      return doc;
    };

    it("rejects the whole batch with `locked` and names the part, changing nothing", () => {
      const doc = locked();
      const error = failure(() => applyBatch(doc, registry, { actor: agent, commands: [
        { command: "part.move", args: { id: "b", x: 3 } },
        { command: "part.move", args: { id: "a", x: 3 } },
      ] }, deps));
      expect(error.code).toBe("locked");
      expect(error.message).toContain("Tanne");
      expect(doc.parts.b!.x).toBe(0);
    });

    it("leaves the user free to change a locked part", () => {
      const out = applyBatch(locked(), registry, { actor: user, commands: [{ command: "part.move", args: { id: "a", x: 3 } }] }, deps);
      expect(out.doc.parts.a!.x).toBe(3);
    });

    it("treats an object with a locked part as locked", () => {
      const doc = base();
      doc.objects.o1 = object();
      doc.parts.a = part({ id: "a", objectId: "o1", locked: true });
      const error = failure(() => applyBatch(doc, registry, { actor: agent, commands: [{ command: "object.move", args: { id: "o1", x: 1 } }] }, deps));
      expect(error.code).toBe("locked");
    });

    it("treats the parts of a locked object as locked", () => {
      const doc = base();
      doc.objects.o1 = object({ locked: true });
      doc.parts.a = part({ id: "a", objectId: "o1" });
      const error = failure(() => applyBatch(doc, registry, { actor: agent, commands: [{ command: "part.move", args: { id: "a", x: 1 } }] }, deps));
      expect(error.code).toBe("locked");
    });

    it("does not block the agent from adding new rows next to a locked part", () => {
      const out = applyBatch(locked(), registry, { actor: agent, commands: [{ command: "layer.create", args: { project: "p1", name: "Neu" } }] }, deps);
      expect(Object.keys(out.doc.layers)).toHaveLength(2);
    });
  });

  it("returns an empty change for a batch that changes nothing", () => {
    const out = applyBatch(base(), registry, { actor: user, commands: [] }, deps);
    expect(out.patches).toEqual([]);
    expect(out.results).toEqual([]);
  });
});

describe("data of read commands", () => {
  it("stays readable after the batch, although it was taken from the draft", () => {
    const reader = new CommandRegistry().register({
      name: "layer.names",
      effect: "read",
      actors: "both",
      description: { de: "Namen lesen", en: "Read names" },
      input: { type: "object", properties: {} },
      run: (draft) => ({ ids: [], summary: "names", data: { layers: Object.values(draft.layers) } }),
    });
    const d = emptyDoc();
    d.layers.l1 = layer({ id: "l1", name: "Hinten" });
    const out = applyBatch(d, reader, { commands: [{ command: "layer.names" }], actor: user }, deps);
    expect(out.results[0]!.data).toEqual({ layers: [expect.objectContaining({ id: "l1", name: "Hinten" })] });
    expect(JSON.stringify(out.results[0]!.data)).toContain("Hinten");
  });
});
