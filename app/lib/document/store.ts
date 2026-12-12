import { eq } from "drizzle-orm";
import type { SqliteRemoteDatabase } from "drizzle-orm/sqlite-proxy";
import type * as schema from "~/database/schemas";
import { tables } from "~/database/schemas";
import { renderer, type Statement } from "./patchSql";
import { emptyDoc, type Doc, type DocTableName } from "./types";

export type { Statement };

/** What the store needs from the database: a drizzle proxy to read, one transaction to write. */
export interface DocStorage {
  orm: SqliteRemoteDatabase<typeof schema>;
  transaction(statements: Statement[]): Promise<void>;
}

/** How long a hold lasts at most. */
export const HOLD_LIMIT_MS = 30_000;

const CATALOG_TABLES = [
  "colors",
  "materials",
  "catalogItems",
  "catalogItemTags",
  "catalogVariants",
  "catalogVariantColors",
  "variantSources",
  "catalogObjectMembers",
] as const satisfies readonly DocTableName[];

const PROJECT_TABLES = ["layers", "templateInstances", "objects", "parts"] as const satisfies readonly DocTableName[];

type AnyRow = Record<string, unknown> & { id: string };

function withoutTimestamps(row: Record<string, unknown>): AnyRow {
  const { createdAt: _c, updatedAt: _u, ...rest } = row;
  return rest as AnyRow;
}

/**
 * The document image in memory and its way to the database. Everything that writes goes through
 * `enqueue`, so the interface and a tool call that run in the same bundle never interleave.
 */
export class DocumentStore {
  private image: Doc = emptyDoc();
  private readonly listeners = new Set<(doc: Doc) => void>();
  private tail: Promise<unknown> = Promise.resolve();

  /** The document image. It is replaced, never edited in place, so the identity changes with every change. */
  get doc(): Doc {
    return this.image;
  }

  set doc(next: Doc) {
    this.image = next;
    for (const listener of this.listeners) listener(next);
  }

  /** Calls `listener` with the new image after every change, whoever made it (interface, tool, undo). Returns the way to stop. */
  subscribe(listener: (doc: Doc) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  constructor(readonly storage: DocStorage) {}

  private readonly holds = new Map<string, { count: number; timer: ReturnType<typeof setTimeout> }>();
  private waiting: { ids: string[]; resolve: () => void }[] = [];

  /**
   * The user is dragging these parts: changes by an agent that mention them wait until `release` (Edge Case
   * "Agent ändert, während der Nutzer zieht"). A hold ends by itself after `HOLD_LIMIT_MS`, so a lost pointer
   * event cannot block an agent for good.
   */
  hold(ids: readonly string[]): void {
    for (const id of ids) {
      const held = this.holds.get(id);
      if (held) clearTimeout(held.timer);
      this.holds.set(id, { count: (held?.count ?? 0) + 1, timer: setTimeout(() => this.drop(id, true), HOLD_LIMIT_MS) });
    }
  }

  release(ids: readonly string[]): void {
    for (const id of ids) this.drop(id, false);
  }

  private drop(id: string, all: boolean): void {
    const held = this.holds.get(id);
    if (!held) return;
    clearTimeout(held.timer);
    if (!all && held.count > 1) this.holds.set(id, { count: held.count - 1, timer: setTimeout(() => this.drop(id, true), HOLD_LIMIT_MS) });
    else this.holds.delete(id);
    const ready = this.waiting.filter((w) => !w.ids.some((x) => this.holds.has(x)));
    this.waiting = this.waiting.filter((w) => !ready.includes(w));
    for (const w of ready) w.resolve();
  }

  /** Resolves when none of `ids` is held any more. */
  untilReleased(ids: readonly string[]): Promise<void> {
    if (!ids.some((id) => this.holds.has(id))) return Promise.resolve();
    return new Promise((resolve) => this.waiting.push({ ids: [...ids], resolve }));
  }

  get heldIds(): string[] {
    return [...this.holds.keys()];
  }

  /** Run `job` after every earlier job has finished, whether those succeeded or failed. */
  enqueue<T>(job: () => Promise<T>): Promise<T> {
    const result = this.tail.then(job, job);
    this.tail = result.catch(() => undefined);
    return result;
  }

  /** A drizzle instance that only renders SQL, for code that plans statements. */
  renderer() {
    return renderer;
  }

  async write(statements: Statement[]): Promise<void> {
    if (statements.length === 0) return;
    await this.storage.transaction(statements);
  }

  async loadCatalog(): Promise<void> {
    const next: Doc = { ...this.doc };
    for (const name of CATALOG_TABLES) {
      const rows = (await this.storage.orm.select().from(tables[name] as never)) as Record<string, unknown>[];
      (next[name] as Record<string, AnyRow>) = Object.fromEntries(rows.map((r) => [r.id as string, withoutTimestamps(r)]));
    }
    this.doc = next;
  }

  /** Load one project and its layers, template instances, objects and parts. Returns false if it does not exist. */
  async loadProject(id: string): Promise<boolean> {
    const found = await this.storage.orm.select().from(tables.projects).where(eq(tables.projects.id, id));
    if (found.length === 0) return false;
    // The document is replaced, never edited in place: Immer freezes what commands return.
    const next = this.withoutProject(this.doc, id);
    next.projects = { ...next.projects, [id]: withoutTimestamps(found[0]!) as never };
    for (const name of PROJECT_TABLES) {
      const table = tables[name];
      const rows = (await this.storage.orm
        .select()
        .from(table as never)
        .where(eq(table.projectId, id))) as Record<string, unknown>[];
      (next[name] as Record<string, AnyRow>) = {
        ...(next[name] as Record<string, AnyRow>),
        ...Object.fromEntries(rows.map((r) => [r.id as string, withoutTimestamps(r)])),
      };
    }
    this.doc = next;
    return true;
  }

  unloadProject(id: string): void {
    this.doc = this.withoutProject(this.doc, id);
  }

  /** A copy of `doc` without the project row and the rows that belong to it. */
  private withoutProject(doc: Doc, projectId: string): Doc {
    const next: Doc = { ...doc };
    next.projects = Object.fromEntries(Object.entries(doc.projects).filter(([key]) => key !== projectId));
    for (const name of PROJECT_TABLES) {
      const rows = doc[name] as Record<string, { projectId: string }>;
      (next[name] as Record<string, { projectId: string }>) = Object.fromEntries(
        Object.entries(rows).filter(([, row]) => row.projectId !== projectId),
      );
    }
    return next;
  }
}
