import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import initSqlJs, { type Database } from "sql.js";
import { sqlJsStorage } from "~/lib/document/sqljsStorage";
import type { DocStorage } from "~/lib/document/store";

const MIGRATIONS = join(__dirname, "../../app/database/migrations");

/** A real SQLite (sql.js) with the migrations of the extension, behind the same drizzle proxy the vault uses. */
export async function createTestStorage(): Promise<DocStorage & { sql: Database }> {
  const SQL = await initSqlJs();
  const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort();
  return sqlJsStorage(new SQL.Database(), files.map((file) => readFileSync(join(MIGRATIONS, file), "utf8")));
}
