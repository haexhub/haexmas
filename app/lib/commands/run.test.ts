import { beforeEach, describe, expect, it } from "vitest";
import { createTestStorage } from "~~/tests/helpers/testDb";
import { testRegistry } from "~~/tests/helpers/registry";
import { DocumentStore } from "~/lib/document/store";
import { HistoryLog } from "~/lib/history/history";
import { CommandRunner } from "./run";
import type { Actor } from "./registry";

const user: Actor = { kind: "user", name: "" };
const agent: Actor = { kind: "agent", name: "Claude", brief: "Baue ein Haus" };

let store: DocumentStore;
let runner: CommandRunner;
let log: HistoryLog;
let n: number;

beforeEach(async () => {
  n = 0;
  const newId = () => `id${++n}`;
  store = new DocumentStore(await createTestStorage());
  log = new HistoryLog(store, newId);
  runner = new CommandRunner(store, testRegistry(), log, newId);
});

const reload = async (projectId: string) => {
  const fresh = new DocumentStore(store.storage);
  await fresh.loadProject(projectId);
  return fresh.doc;
};

describe("CommandRunner", () => {
  it("writes the change to the database and records one history step with author and brief", async () => {
    const out = await runner.run({
      actor: agent,
      scope: "p1",
      commands: [{ command: "project.create", args: { name: "Haus" } }],
    });
    const projectId = out.results[0]!.ids[0]!;
    expect((await reload(projectId)).projects[projectId]!.name).toBe("Haus");

    const [step] = await log.list(out.scope);
    expect(out.historySeq).toBe(1);
    expect(step).toMatchObject({ seq: 1, authorKind: "agent", authorName: "Claude", brief: "Baue ein Haus", undone: false });
    expect(step!.description).toContain("Project Haus");
    expect(step!.time).toBeInstanceOf(Date);
  });

  it("records a whole batch as one step", async () => {
    await runner.run({ actor: user, scope: "s", commands: [{ command: "project.create", args: { name: "A" } }] });
    await runner.run({
      actor: user,
      scope: "s",
      commands: [
        { command: "part.add", args: { project: "id1" } },
        { command: "part.add", args: { project: "id1", x: 5 } },
      ],
    });
    expect(await log.list("s")).toHaveLength(2);
  });

  it("writes nothing and records nothing when a command fails", async () => {
    const before = store.doc;
    await expect(
      runner.run({
        actor: user,
        scope: "s",
        commands: [
          { command: "project.create", args: { name: "A" } },
          { command: "project.rename", args: { id: "nope", name: "B" } },
        ],
      }),
    ).rejects.toMatchObject({ code: "not_found", commandIndex: 1 });
    expect(store.doc).toBe(before);
    expect(await log.list("s")).toEqual([]);
  });

  it("undoes and redoes a step, in memory and in the database", async () => {
    await runner.run({ actor: user, scope: "s", commands: [{ command: "project.create", args: { name: "A" } }] });
    await runner.run({ actor: user, scope: "s", commands: [{ command: "project.rename", args: { id: "id1", name: "B" } }] });

    await runner.run({ actor: user, scope: "s", commands: [{ command: "history.undo" }] });
    expect(store.doc.projects.id1!.name).toBe("A");
    expect((await reload("id1")).projects.id1!.name).toBe("A");
    expect(await log.canRedo("s")).toBe(true);

    await runner.run({ actor: user, scope: "s", commands: [{ command: "history.redo" }] });
    expect(store.doc.projects.id1!.name).toBe("B");
    expect((await reload("id1")).projects.id1!.name).toBe("B");
    expect(await log.canRedo("s")).toBe(false);
  });

  it("undoes several steps at once", async () => {
    await runner.run({ actor: user, scope: "s", commands: [{ command: "project.create", args: { name: "A" } }] });
    await runner.run({ actor: user, scope: "s", commands: [{ command: "project.rename", args: { id: "id1", name: "B" } }] });
    await runner.run({ actor: user, scope: "s", commands: [{ command: "project.rename", args: { id: "id1", name: "C" } }] });
    await runner.run({ actor: user, scope: "s", commands: [{ command: "history.undo", args: { steps: 2 } }] });
    expect(store.doc.projects.id1!.name).toBe("A");
  });

  it("drops the redo steps when a new step follows an undo", async () => {
    await runner.run({ actor: user, scope: "s", commands: [{ command: "project.create", args: { name: "A" } }] });
    await runner.run({ actor: user, scope: "s", commands: [{ command: "project.rename", args: { id: "id1", name: "B" } }] });
    await runner.run({ actor: user, scope: "s", commands: [{ command: "history.undo" }] });
    await runner.run({ actor: agent, scope: "s", commands: [{ command: "project.rename", args: { id: "id1", name: "X" } }] });
    expect(await log.canRedo("s")).toBe(false);
    expect((await log.list("s")).map((e) => e.seq)).toEqual([1, 2]);
  });

  it("answers an undo with nothing to undo without failing", async () => {
    const out = await runner.run({ actor: user, scope: "s", commands: [{ command: "history.undo" }] });
    expect(out.results[0]!.summary).toBe("Nothing to undo.");
    expect(out.changed).toBe(0);
  });

  it("refuses undo mixed with other commands and absurd step counts", async () => {
    await expect(
      runner.run({ actor: user, scope: "s", commands: [{ command: "history.undo" }, { command: "project.create", args: { name: "A" } }] }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      runner.run({ actor: user, scope: "s", commands: [{ command: "history.undo", args: { steps: 99 } }] }),
    ).rejects.toMatchObject({ code: "invalid_input" });
  });

  it("deletes the history of a deleted project and records the deletion in the catalog scope", async () => {
    await runner.run({ actor: user, scope: "p", commands: [{ command: "project.create", args: { name: "A" } }] });
    await runner.run({
      actor: user,
      scope: "id1",
      commands: [{ command: "project.rename", args: { id: "id1", name: "B" } }],
    });
    expect(await log.list("id1")).toHaveLength(1);

    const out = await runner.run({
      actor: user,
      scope: "id1",
      commands: [{ command: "project.delete", args: { id: "id1" } }],
    });
    expect(out.scope).toBe("catalog");
    expect(await log.list("id1")).toEqual([]);
    expect(await reload("id1")).toMatchObject({ projects: {} });

    // The deletion can be undone from the catalog scope and brings the project back.
    await runner.run({ actor: user, scope: "catalog", commands: [{ command: "history.undo" }] });
    expect((await reload("id1")).projects.id1!.name).toBe("B");
  });

  it("returns read-only batches without a history step", async () => {
    const out = await runner.run({ actor: user, scope: "s", commands: [] });
    expect(out.historySeq).toBeNull();
    expect(await log.list("s")).toEqual([]);
  });

  it("runs two simultaneous calls one after the other", async () => {
    await runner.run({ actor: user, scope: "s", commands: [{ command: "project.create", args: { name: "A" } }] });
    const calls = Array.from({ length: 5 }, (_, i) =>
      runner.run({ actor: user, scope: "s", commands: [{ command: "project.rename", args: { id: "id1", name: `N${i}` } }] }),
    );
    const outputs = await Promise.all(calls);
    expect(outputs.map((o) => o.historySeq)).toEqual([2, 3, 4, 5, 6]);
    expect(store.doc.projects.id1!.name).toBe("N4");
  });
});

describe("CommandRunner watchers", () => {
  it("tell every run that changed something, with who ran it, and nothing for a read", async () => {
    const events: { actor: string; seq: number | null }[] = [];
    const stop = runner.onRun(({ input, output }) => events.push({ actor: input.actor.kind, seq: output.historySeq }));
    await runner.run({ actor: agent, scope: "s", commands: [{ command: "project.create", args: { name: "A" } }] });
    await runner.run({ actor: user, scope: "s", commands: [] });
    await runner.run({ actor: user, scope: "s", commands: [{ command: "history.undo" }] });
    stop();
    await runner.run({ actor: user, scope: "s", commands: [{ command: "history.redo" }] });
    expect(events).toEqual([
      { actor: "agent", seq: 1 },
      { actor: "user", seq: null },
    ]);
  });
});
