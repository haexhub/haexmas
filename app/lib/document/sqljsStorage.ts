import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "~/database/schemas";
import type { DocStorage, Statement } from "./store";

/** The part of a sql.js database this needs. Passing it in keeps sql.js out of the production bundle. */
export interface SqlJsDatabase {
  run(sql: string, params?: never[]): unknown;
  exec(sql: string, params?: never[]): { values: unknown[][] }[];
}

/**
 * A real SQLite (sql.js) with the migrations applied, behind the same drizzle proxy the vault
 * uses. Used by the tests and by the development mode outside the vault.
 */
export function sqlJsStorage<D extends SqlJsDatabase>(sql: D, migrations: readonly string[]): DocStorage & { sql: D } {
  for (const file of migrations) {
    for (const statement of file.split("--> statement-breakpoint")) sql.run(statement);
  }

  const orm = drizzle<typeof schema>(
    async (query, params, method) => {
      if (method === "run") {
        sql.run(query, params as never[]);
        return { rows: [] };
      }
      const result = sql.exec(query, params as never[]);
      const rows = result[0]?.values ?? [];
      return { rows: method === "get" ? rows.slice(0, 1) : rows };
    },
    { schema },
  );

  const transaction = async (statements: Statement[]) => {
    sql.run("BEGIN");
    try {
      for (const s of statements) sql.run(s.sql, s.params as never[]);
      sql.run("COMMIT");
    } catch (error) {
      sql.run("ROLLBACK");
      throw error;
    }
  };

  return { orm, transaction, sql };
}
