import { beforeEach, describe, expect, it } from "vitest";
import { produceWithPatches, enablePatches } from "immer";
import { createTestStorage } from "~~/tests/helpers/testDb";
import { patchesToStatements } from "./patchSql";
import { DocumentStore } from "./store";
import type { Doc, Project } from "./types";

enablePatches();

const project = (over: Partial<Project> = {}): Project => ({
  id: "p1",
  name: "Entwurf",
  boundsW: null,
  boundsH: null,
  minWeb: 1.5,
  stepSmall: 0.5,
  stepLarge: 5,
  grid: 5,
  ...over,
});

let store: DocumentStore;

/** Apply a change like a command does: Immer draft, then the patches as SQL in one transaction. */
async function change(recipe: (draft: Doc) => void): Promise<void> {
  const [next, patches] = produceWithPatches(store.doc, recipe);
  await store.write(patchesToStatements(patches, next));
  store.doc = next;
}

beforeEach(async () => {
  store = new DocumentStore(await createTestStorage());
});

describe("DocumentStore", () => {
  it("writes an added row and reads it back", async () => {
    await change((d) => {
      d.projects.p1 = project();
    });
    const other = new DocumentStore(store.storage);
    expect(await other.loadProject("p1")).toBe(true);
    expect(other.doc.projects.p1).toEqual(project());
  });

  it("writes only the changed column of a row", async () => {
    await change((d) => {
      d.projects.p1 = project();
    });
    const [next, patches] = produceWithPatches(store.doc, (d) => {
      d.projects.p1!.name = "Neu";
    });
    const statements = patchesToStatements(patches, next);
    expect(statements).toHaveLength(1);
    expect(statements[0]!.sql).toMatch(/^update .*set "name" = \?/i);
    expect(statements[0]!.sql).not.toMatch(/min_web/);
  });

  it("deletes a removed row", async () => {
    await change((d) => {
      d.projects.p1 = project();
    });
    await change((d) => {
      delete d.projects.p1;
    });
    const other = new DocumentStore(store.storage);
    expect(await other.loadProject("p1")).toBe(false);
  });

  it("stores JSON, boolean and null columns faithfully", async () => {
    await change((d) => {
      d.projects.p1 = project({ boundsW: 600, boundsH: 400 });
      d.layers.l1 = { id: "l1", projectId: "p1", name: "Hinten", position: 0, thickness: 6, gap: 0, visible: false };
      d.templateInstances.t1 = { id: "t1", projectId: "p1", templateId: "schwibbogen", params: { width: 600, shape: "ellipse" } };
    });
    const other = new DocumentStore(store.storage);
    await other.loadProject("p1");
    expect(other.doc.layers.l1!.visible).toBe(false);
    expect(other.doc.templateInstances.t1!.params).toEqual({ width: 600, shape: "ellipse" });
    expect(other.doc.projects.p1!.boundsW).toBe(600);
  });

  it("writes a change deep inside a JSON column as the whole column", async () => {
    await change((d) => {
      d.projects.p1 = project();
      d.templateInstances.t1 = { id: "t1", projectId: "p1", templateId: "schwibbogen", params: { width: 600, height: 400 } };
    });
    await change((d) => {
      d.templateInstances.t1!.params.width = 700;
    });
    const other = new DocumentStore(store.storage);
    await other.loadProject("p1");
    expect(other.doc.templateInstances.t1!.params).toEqual({ width: 700, height: 400 });
  });

  it("changes nothing when one statement of the transaction fails", async () => {
    await change((d) => {
      d.projects.p1 = project();
    });
    const [next, patches] = produceWithPatches(store.doc, (d) => {
      d.projects.p2 = project({ id: "p2" });
      d.projects.p1!.name = "Neu";
    });
    const statements = patchesToStatements(patches, next);
    statements.push({ sql: "INSERT INTO no_such_table VALUES (1)", params: [] });
    await expect(store.write(statements)).rejects.toThrow();
    const other = new DocumentStore(store.storage);
    expect(await other.loadProject("p2")).toBe(false);
    await other.loadProject("p1");
    expect(other.doc.projects.p1!.name).toBe("Entwurf");
  });

  it("loads only the rows of the requested project and can unload them", async () => {
    await change((d) => {
      d.projects.p1 = project();
      d.projects.p2 = project({ id: "p2", name: "Zwei" });
      d.layers.a = { id: "a", projectId: "p1", name: "A", position: 0, thickness: 4, gap: 0, visible: true };
      d.layers.b = { id: "b", projectId: "p2", name: "B", position: 0, thickness: 4, gap: 0, visible: true };
    });
    const other = new DocumentStore(store.storage);
    await other.loadProject("p1");
    expect(Object.keys(other.doc.layers)).toEqual(["a"]);
    other.unloadProject("p1");
    expect(other.doc.projects).toEqual({});
    expect(other.doc.layers).toEqual({});
  });

  it("runs queued jobs one after another, also after a failure", async () => {
    const order: string[] = [];
    const slow = store.enqueue(async () => {
      await new Promise((r) => setTimeout(r, 20));
      order.push("slow");
    });
    const failing = store.enqueue(async () => {
      order.push("failing");
      throw new Error("boom");
    });
    const last = store.enqueue(async () => {
      order.push("last");
    });
    await slow;
    await expect(failing).rejects.toThrow("boom");
    await last;
    expect(order).toEqual(["slow", "failing", "last"]);
  });
});

describe("DocumentStore.subscribe", () => {
  it("tells every change of the image, also loading, until the subscriber stops", async () => {
    const seen: string[][] = [];
    const stop = store.subscribe((doc) => seen.push(Object.keys(doc.projects)));
    await change((draft) => {
      draft.projects.p1 = project();
    });
    store.unloadProject("p1");
    stop();
    store.unloadProject("p1");
    expect(seen).toEqual([["p1"], []]);
  });
});
