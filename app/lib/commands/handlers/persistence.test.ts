import { beforeEach, describe, expect, it } from "vitest";
import { createTestStorage } from "~~/tests/helpers/testDb";
import { DocumentStore } from "~/lib/document/store";
import { HistoryLog } from "~/lib/history/history";
import { createRegistry } from ".";
import type { Actor } from "../registry";
import { CommandRunner } from "../run";

const user: Actor = { kind: "user", name: "" };

let store: DocumentStore;
let runner: CommandRunner;
let log: HistoryLog;

beforeEach(async () => {
  let n = 0;
  const newId = () => `id${++n}`;
  store = new DocumentStore(await createTestStorage());
  log = new HistoryLog(store, newId);
  runner = new CommandRunner(store, createRegistry(), log, newId);
});

const reload = async (projectId: string) => {
  const fresh = new DocumentStore(store.storage);
  await fresh.loadProject(projectId);
  return fresh.doc;
};

describe("project and layer commands against the database", () => {
  it("writes a project and its layers as rows and reads them back", async () => {
    const created = await runner.run({ actor: user, commands: [{ command: "project.create", args: { name: "Bogen", bounds: { width: 600, height: 400 } } }] });
    const projectId = created.results[0]!.ids[0]!;
    await runner.run({
      actor: user,
      scope: projectId,
      commands: [
        { command: "layer.create", args: { project: projectId, name: "Hinten", thickness: 3 } },
        { command: "layer.create", args: { project: projectId, name: "Vorn" } },
        { command: "layer.update", args: { id: { ref: "#0.ids[0]" }, visible: false } },
      ],
    });
    const doc = await reload(projectId);
    expect(doc.projects[projectId]).toMatchObject({ name: "Bogen", boundsW: 600, boundsH: 400, minWeb: 1.5 });
    const layers = Object.values(doc.layers).sort((a, b) => a.position - b.position);
    expect(layers.map((l) => [l.name, l.position, l.thickness, l.visible])).toEqual([
      ["Hinten", 0, 3, false],
      ["Vorn", 1, 4, true],
    ]);
  });

  it("undo takes the whole layer batch back, redo restores it", async () => {
    const created = await runner.run({ actor: user, commands: [{ command: "project.create", args: { name: "A" } }] });
    const projectId = created.results[0]!.ids[0]!;
    await runner.run({
      actor: user,
      scope: projectId,
      commands: [
        { command: "layer.create", args: { project: projectId, name: "L1" } },
        { command: "layer.create", args: { project: projectId, name: "L2" } },
      ],
    });
    await runner.run({ actor: user, scope: projectId, commands: [{ command: "history.undo", args: {} }] });
    expect(Object.keys((await reload(projectId)).layers)).toEqual([]);
    await runner.run({ actor: user, scope: projectId, commands: [{ command: "history.redo", args: {} }] });
    expect(Object.keys((await reload(projectId)).layers)).toHaveLength(2);
  });

  it("deleting a project removes its rows and its history, and the deletion is recorded in the catalog scope", async () => {
    const created = await runner.run({ actor: user, commands: [{ command: "project.create", args: { name: "Weg" } }] });
    const projectId = created.results[0]!.ids[0]!;
    await runner.run({ actor: user, scope: projectId, commands: [{ command: "layer.create", args: { project: projectId, name: "L" } }] });
    const out = await runner.run({
      actor: user,
      scope: projectId,
      allowDestructive: true,
      commands: [{ command: "project.delete", args: { project: projectId } }],
    });
    expect(out.scope).toBe("catalog");
    expect(await log.list(projectId)).toEqual([]);
    const doc = await reload(projectId);
    expect(doc.projects).toEqual({});
    expect(doc.layers).toEqual({});
  });
});
