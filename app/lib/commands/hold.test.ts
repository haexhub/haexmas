import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestStorage } from "~~/tests/helpers/testDb";
import { testRegistry } from "~~/tests/helpers/registry";
import { DocumentStore, HOLD_LIMIT_MS } from "~/lib/document/store";
import { HistoryLog } from "~/lib/history/history";
import { CommandRunner } from "./run";
import type { Actor } from "./registry";

const user: Actor = { kind: "user", name: "" };
const agent: Actor = { kind: "agent", name: "Claude", brief: "Umbenennen" };

let store: DocumentStore;
let runner: CommandRunner;
let projectId: string;

beforeEach(async () => {
  let n = 0;
  const newId = () => `id${++n}`;
  store = new DocumentStore(await createTestStorage());
  runner = new CommandRunner(store, testRegistry(), new HistoryLog(store, newId), newId);
  const out = await runner.run({ actor: user, scope: "s", commands: [{ command: "project.create", args: { name: "Haus" } }] });
  projectId = out.results[0]!.ids[0]!;
});

afterEach(() => vi.useRealTimers());

const rename = (actor: Actor, name: string) => runner.run({ actor, scope: projectId, commands: [{ command: "project.rename", args: { id: projectId, name } }] });
const flush = () => new Promise((resolve) => setTimeout(resolve, 5));

describe("hold while the user drags", () => {
  it("makes an agent's change to a held part wait for the release and then goes on top of the user's change", async () => {
    store.hold([projectId]);
    let done = false;
    const pending = rename(agent, "Agent").then((out) => ((done = true), out));
    await flush();
    expect(done).toBe(false);
    expect(store.doc.projects[projectId]!.name).toBe("Haus");

    await rename(user, "Nutzer");
    expect(store.doc.projects[projectId]!.name).toBe("Nutzer");
    store.release([projectId]);
    await pending;
    expect(store.doc.projects[projectId]!.name).toBe("Agent");
  });

  it("does not hold changes to other parts or changes by the user", async () => {
    store.hold(["somebody-else"]);
    await rename(agent, "Agent");
    expect(store.doc.projects[projectId]!.name).toBe("Agent");
    store.hold([projectId]);
    await rename(user, "Nutzer");
    expect(store.doc.projects[projectId]!.name).toBe("Nutzer");
    store.release([projectId, "somebody-else"]);
  });

  it("counts holds: two drags need two releases", async () => {
    store.hold([projectId]);
    store.hold([projectId]);
    store.release([projectId]);
    expect(store.heldIds).toEqual([projectId]);
    store.release([projectId]);
    expect(store.heldIds).toEqual([]);
  });

  it("lets go by itself after the limit, so a lost pointer event cannot block an agent", async () => {
    vi.useFakeTimers();
    store.hold([projectId]);
    const waiting = store.untilReleased([projectId]);
    vi.advanceTimersByTime(HOLD_LIMIT_MS + 1);
    await waiting;
    expect(store.heldIds).toEqual([]);
  });
});
