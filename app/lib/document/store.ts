import { eq } from "drizzle-orm";
import type { SqliteRemoteDatabase } from "drizzle-orm/sqlite-proxy";
import type * as schema from "~/database/schemas";
import { tables } from "~/database/schemas";
import type { Statement } from "./patchSql";
import { emptyDoc, type Doc, type DocTableName } from "./types";

export type { Statement };

/** What the store needs from the database: a drizzle proxy to read, one transaction to write. */
export interface DocStorage {
  orm: SqliteRemoteDatabase<typeof schema>;
  transaction(statements: Statement[]): Promise<void>;
}

const CATALOG_TABLES = [
  "colors",
  "materials",
  "catalogItems",
  "catalogItemTags",
  "catalogVariants",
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
  doc: Doc = emptyDoc();
  private tail: Promise<unknown> = Promise.resolve();

  constructor(readonly storage: DocStorage) {}

  /** Run `job` after every earlier job has finished, whether those succeeded or failed. */
  enqueue<T>(job: () => Promise<T>): Promise<T> {
    const result = this.tail.then(job, job);
    this.tail = result.catch(() => undefined);
    return result;
  }

  async write(statements: Statement[]): Promise<void> {
    if (statements.length === 0) return;
    await this.storage.transaction(statements);
  }

  async loadCatalog(): Promise<void> {
    for (const name of CATALOG_TABLES) {
      const rows = (await this.storage.orm.select().from(tables[name] as never)) as Record<string, unknown>[];
      (this.doc[name] as Record<string, AnyRow>) = Object.fromEntries(
        rows.map((r) => [r.id as string, withoutTimestamps(r)]),
      );
    }
  }

  /** Load one project and its layers, template instances, objects and parts. Returns false if it does not exist. */
  async loadProject(id: string): Promise<boolean> {
    const found = await this.storage.orm.select().from(tables.projects).where(eq(tables.projects.id, id));
    if (found.length === 0) return false;
    this.doc.projects[id] = withoutTimestamps(found[0]!) as never;
    for (const name of PROJECT_TABLES) {
      const table = tables[name];
      const rows = (await this.storage.orm
        .select()
        .from(table as never)
        .where(eq(table.projectId, id))) as Record<string, unknown>[];
      this.removeProjectRows(name, id);
      for (const row of rows) (this.doc[name] as Record<string, AnyRow>)[row.id as string] = withoutTimestamps(row);
    }
    return true;
  }

  unloadProject(id: string): void {
    this.doc.projects = Object.fromEntries(Object.entries(this.doc.projects).filter(([key]) => key !== id));
    for (const name of PROJECT_TABLES) this.removeProjectRows(name, id);
  }

  private removeProjectRows(name: (typeof PROJECT_TABLES)[number], projectId: string): void {
    const rows = this.doc[name] as Record<string, { projectId: string }>;
    (this.doc[name] as Record<string, { projectId: string }>) = Object.fromEntries(
      Object.entries(rows).filter(([, row]) => row.projectId !== projectId),
    );
  }
}
