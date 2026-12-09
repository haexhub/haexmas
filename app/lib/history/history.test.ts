import { beforeEach, describe, expect, it } from "vitest";
import { createTestStorage } from "~~/tests/helpers/testDb";
import { testRegistry } from "~~/tests/helpers/registry";
import type { Actor } from "~/lib/commands/registry";
import { CommandRunner } from "~/lib/commands/run";
import { DocumentStore } from "~/lib/document/store";
import type { Doc } from "~/lib/document/types";
import { HISTORY_LIMIT, HistoryLog } from "./history";

const user: Actor = { kind: "user", name: "" };
const agent: Actor = { kind: "agent", name: "Codex" };

/** A small seeded generator, so the random runs repeat exactly. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let store: DocumentStore;
let runner: CommandRunner;
let log: HistoryLog;

beforeEach(async () => {
  let n = 0;
  const newId = () => `id${++n}`;
  store = new DocumentStore(await createTestStorage());
  log = new HistoryLog(store, newId);
  runner = new CommandRunner(store, testRegistry(), log, newId);
});

const clone = (doc: Doc): Doc => structuredClone(doc);

async function reloaded(projectId: string): Promise<Doc> {
  const fresh = new DocumentStore(store.storage);
  await fresh.loadProject(projectId);
  return fresh.doc;
}

describe("history", () => {
  it("restores the earlier state exactly after any number of changes and as many undo steps (SC-008)", async () => {
    for (const seed of [1, 7, 2026]) {
      let n = 0;
      const newId = () => `s${seed}-${++n}`;
      store = new DocumentStore(await createTestStorage());
      log = new HistoryLog(store, newId);
      runner = new CommandRunner(store, testRegistry(), log, newId);

      await runner.run({ actor: user, scope: "p", commands: [{ command: "project.create", args: { name: "Start" } }] });
      const projectId = `s${seed}-1`;
      const initial = clone(store.doc);
      const random = mulberry32(seed);

      const steps = 30 + Math.floor(random() * 10);
      for (let i = 0; i < steps; i++) {
        const parts = Object.keys(store.doc.parts);
        const pick = random();
        const who = random() < 0.5 ? user : agent;
        if (pick < 0.35 || parts.length === 0) {
          await runner.run({ actor: who, scope: projectId, commands: [{ command: "part.add", args: { project: projectId, x: Math.round(random() * 100) } }] });
        } else if (pick < 0.85) {
          const id = parts[Math.floor(random() * parts.length)]!;
          await runner.run({ actor: who, scope: projectId, commands: [{ command: "part.move", args: { id, x: Math.round(random() * 100) } }] });
        } else {
          await runner.run({ actor: who, scope: projectId, commands: [{ command: "project.rename", args: { id: projectId, name: `N${i}` } }] });
        }
      }
      const final = clone(store.doc);

      await runner.run({ actor: user, scope: projectId, commands: [{ command: "history.undo", args: { steps: 20 } }] });
      await runner.run({ actor: user, scope: projectId, commands: [{ command: "history.undo", args: { steps: 20 } }] });
      expect(await log.canUndo(projectId)).toBe(false);
      // The project was created in another scope, so everything after it is undone: the initial project remains.
      expect(store.doc).toEqual(initial);
      expect(await reloaded(projectId)).toEqual(initial);

      await runner.run({ actor: user, scope: projectId, commands: [{ command: "history.redo", args: { steps: 20 } }] });
      await runner.run({ actor: user, scope: projectId, commands: [{ command: "history.redo", args: { steps: 20 } }] });
      expect(store.doc).toEqual(final);
      expect(await reloaded(projectId)).toEqual(final);
    }
  });

  it("keeps the last HISTORY_LIMIT steps and no more", async () => {
    await runner.run({ actor: user, scope: "p", commands: [{ command: "project.create", args: { name: "A" } }] });
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) {
      await runner.run({ actor: user, scope: "id1", commands: [{ command: "project.rename", args: { id: "id1", name: `N${i}` } }] });
    }
    const entries = await log.list("id1");
    expect(entries).toHaveLength(HISTORY_LIMIT);
    expect(entries.at(-1)!.seq).toBe(HISTORY_LIMIT + 5);
    expect(HISTORY_LIMIT).toBeGreaterThanOrEqual(200);

    const fresh = new HistoryLog(store, () => "x");
    expect(await fresh.list("id1")).toHaveLength(HISTORY_LIMIT);
  }, 30000);

  it("survives a restart: a fresh log reads the steps and can undo them", async () => {
    await runner.run({ actor: user, scope: "p", commands: [{ command: "project.create", args: { name: "A" } }] });
    await runner.run({ actor: agent, scope: "id1", commands: [{ command: "project.rename", args: { id: "id1", name: "B" } }] });

    const restartedStore = new DocumentStore(store.storage);
    await restartedStore.loadProject("id1");
    const restartedLog = new HistoryLog(restartedStore, () => "z");
    const restarted = new CommandRunner(restartedStore, testRegistry(), restartedLog, () => "z");
    const steps = await restartedLog.list("id1");
    expect(steps.map((e) => e.authorName)).toEqual(["Codex"]);

    await restarted.run({ actor: user, scope: "id1", commands: [{ command: "history.undo" }] });
    expect(restartedStore.doc.projects.id1!.name).toBe("A");
  });

  it("reports a conflict when the document has changed so that a step no longer fits", async () => {
    await runner.run({ actor: user, scope: "p", commands: [{ command: "project.create", args: { name: "A" } }] });
    const added = await runner.run({ actor: user, scope: "id1", commands: [{ command: "part.add", args: { project: "id1" } }] });
    const partId = added.results[0]!.ids[0]!;
    await runner.run({ actor: user, scope: "id1", commands: [{ command: "part.move", args: { id: partId, x: 4 } }] });
    // Another device removed the part behind the log's back.
    store.doc = { ...store.doc, parts: {} };
    await expect(
      runner.run({ actor: user, scope: "id1", commands: [{ command: "history.undo" }] }),
    ).rejects.toMatchObject({ code: "conflict" });
  });
});
