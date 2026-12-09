import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import initSqlJs, { type Database } from "sql.js";
import * as schema from "~/database/schemas";
import type { DocStorage, Statement } from "~/lib/document/store";

const MIGRATIONS = join(__dirname, "../../app/database/migrations");

/** A real SQLite (sql.js) with the migrations of the extension, behind the same drizzle proxy the vault uses. */
export async function createTestStorage(): Promise<DocStorage & { sql: Database }> {
  const SQL = await initSqlJs();
  const sql = new SQL.Database();
  const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    for (const statement of readFileSync(join(MIGRATIONS, file), "utf8").split("--> statement-breakpoint")) {
      sql.run(statement);
    }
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
