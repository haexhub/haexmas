import { eq, getTableColumns } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { tables } from "~/database/schemas";
import { DOC_TABLES, type Doc, type DocPatch, type DocTableName } from "./types";

export interface Statement {
  sql: string;
  params: unknown[];
}

/** A drizzle instance that never talks to a database: it only renders SQL with its parameters. */
export const renderer = drizzle(async () => ({ rows: [] }));

type AnyRow = Record<string, unknown>;

interface RowChange {
  table: DocTableName;
  id: string;
  removed: boolean;
  inserted: boolean;
  replaced: boolean;
  columns: Set<string>;
}

const isDocTable = (name: unknown): name is DocTableName =>
  typeof name === "string" && (DOC_TABLES as readonly string[]).includes(name);

/** What the patches say happened to each row, in the order the rows were first touched. */
function collectChanges(patches: readonly DocPatch[]): RowChange[] {
  const changes = new Map<string, RowChange>();
  for (const patch of patches) {
    const [table, id, column] = patch.path;
    if (!isDocTable(table) || typeof id !== "string") {
      throw new Error(`Patch path does not address a row: ${JSON.stringify(patch.path)}`);
    }
    const key = `${table}\u0000${id}`;
    let change = changes.get(key);
    if (!change) {
      change = { table, id, removed: false, inserted: false, replaced: false, columns: new Set() };
      changes.set(key, change);
    }
    if (patch.path.length === 2) {
      if (patch.op === "remove") {
        change.removed = true;
        change.inserted = false;
        change.replaced = false;
        change.columns.clear();
      } else if (patch.op === "add") {
        change.inserted = true;
      } else {
        change.replaced = true;
      }
    } else {
      change.columns.add(String(column));
    }
  }
  return [...changes.values()];
}

const render = (query: { toSQL(): { sql: string; params: unknown[] } }): Statement => {
  const { sql, params } = query.toSQL();
  return { sql, params };
};

/**
 * SQL for a list of Immer patches on the document image. The path `[table, id, column]` names
 * the column to write (data-model.md, history); a change deeper inside a JSON column writes
 * that whole column from the document's final state. `doc` must be the state after the patches.
 */
export function patchesToStatements(patches: readonly DocPatch[], doc: Doc): Statement[] {
  const statements: Statement[] = [];
  for (const change of collectChanges(patches)) {
    const table = tables[change.table];
    const row = doc[change.table][change.id] as AnyRow | undefined;
    const idColumn = (table as unknown as { id: never }).id;

    if (change.removed) statements.push(render(renderer.delete(table).where(eq(idColumn, change.id))));
    if (!row) continue;

    if (change.inserted || change.removed) {
      statements.push(render(renderer.insert(table).values(row as never)));
    } else if (change.replaced) {
      const { id: _id, ...rest } = row;
      statements.push(render(renderer.update(table).set(nullify(rest) as never).where(eq(idColumn, change.id))));
    } else if (change.columns.size > 0) {
      const known = getTableColumns(table) as Record<string, unknown>;
      const values: AnyRow = {};
      for (const column of change.columns) {
        if (!(column in known)) throw new Error(`Unknown column ${change.table}.${column}`);
        values[column] = row[column] ?? null;
      }
      statements.push(render(renderer.update(table).set(values as never).where(eq(idColumn, change.id))));
    }
  }
  return statements;
}

function nullify(row: AnyRow): AnyRow {
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v ?? null]));
}
