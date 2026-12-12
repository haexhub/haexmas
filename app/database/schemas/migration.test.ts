import { readFileSync } from "node:fs";
import { join } from "node:path";
import initSqlJs from "sql.js";
import { describe, expect, it } from "vitest";
import { loadProject } from "~~/tests/helpers/loadProject";

const DIR = join(__dirname, "../migrations");
const P = "92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__";
const run = (db: initSqlJs.Database, file: string) => {
  for (const statement of readFileSync(join(DIR, file), "utf8").split("--> statement-breakpoint")) db.run(statement);
};

describe("migration 0001: colors per variant and textures", () => {
  it("turns the one color of every variant into the first entry of its color list", async () => {
    const SQL = await initSqlJs();
    const db = new SQL.Database();
    run(db, "0000_large_the_professor.sql");
    db.run(`INSERT INTO "${P}colors" (id, name, value, transparency) VALUES ('c1', 'Natur', '#d9b27c', 'opaque')`);
    const variant = (id: string, color: string | null) =>
      db.run(`INSERT INTO "${P}catalog_variants" (id, item_id, position, color_id, size_mode) VALUES ('${id}', 'i1', 0, ${color ? `'${color}'` : "NULL"}, 'free')`);
    variant("v1", "c1");
    variant("v2", null);

    run(db, "0001_catalog_colors_textures.sql");

    const rows = db.exec(`SELECT id, variant_id, color_id, position FROM "${P}catalog_variant_colors"`)[0]!.values;
    expect(rows).toEqual([["v1:c1", "v1", "c1", 0]]);
    expect(db.exec(`SELECT texture FROM "${P}colors"`)[0]!.values).toEqual([[null]]);
  });

  it("works on a catalog without any variants", async () => {
    const SQL = await initSqlJs();
    const db = new SQL.Database();
    run(db, "0000_large_the_professor.sql");
    run(db, "0001_catalog_colors_textures.sql");
    expect(db.exec(`SELECT count(*) FROM "${P}catalog_variant_colors"`)[0]!.values).toEqual([[0]]);
  });
});

const snake = (name: string) => name.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const TABLES = ["colors", "materials", "catalogItems", "catalogVariants", "projects", "layers", "parts"] as const;
const FIXTURES = ["clean", "known-errors", "three-materials"];

/** Writes the rows of a fixture into the tables as they were at 0000; fields a table has no column for are left out. */
function insertFixture(db: initSqlJs.Database, name: string): void {
  const doc = loadProject(name);
  for (const key of TABLES) {
    const table = `${P}${snake(key)}`;
    const columns = (db.exec(`PRAGMA table_info("${table}")`)[0]?.values ?? []).map((row) => String(row[1]));
    for (const row of Object.values(doc[key] as Record<string, Record<string, unknown>>)) {
      const entries = Object.entries(row)
        .map(([field, value]) => [snake(field), value] as const)
        .filter(([column, value]) => columns.includes(column) && value !== undefined);
      const stored = entries.map(([, value]) => (value !== null && typeof value === "object" ? JSON.stringify(value) : typeof value === "boolean" ? Number(value) : value));
      db.run(`INSERT INTO "${table}" (${entries.map(([column]) => `"${column}"`).join(", ")}) VALUES (${entries.map(() => "?").join(", ")})`, stored as initSqlJs.SqlValue[]);
    }
  }
}

/** All rows of a table at 0000, with the columns it had then, in a fixed order. */
const rowsOf = (db: initSqlJs.Database, table: string, columns: string[]) =>
  db.exec(`SELECT ${columns.map((c) => `"${c}"`).join(", ")} FROM "${P}${table}" ORDER BY id`)[0]?.values ?? [];

describe("migration 0001 on the example and test projects (SC-002)", () => {
  it.each(FIXTURES)("keeps every part, layer and color of %s as it was", async (name) => {
    const SQL = await initSqlJs();
    const db = new SQL.Database();
    run(db, "0000_large_the_professor.sql");
    insertFixture(db, name);
    const columnsOf = (table: string) => (db.exec(`PRAGMA table_info("${P}${table}")`)[0]?.values ?? []).map((row) => String(row[1]));
    const tables = ["colors", "materials", "catalog_items", "catalog_variants", "projects", "layers", "parts"];
    const before = Object.fromEntries(tables.map((t) => [t, rowsOf(db, t, columnsOf(t).filter((c) => !c.endsWith("_at")))]));
    const fixtureColors = loadProject(name).colors;
    expect(before.parts!.length).toBeGreaterThan(0);

    run(db, "0001_catalog_colors_textures.sql");

    for (const table of tables) expect(rowsOf(db, table, columnsOf(table).filter((c) => !c.endsWith("_at") && c !== "texture")), table).toEqual(before[table]);
    // Every color is still there and has no texture; every variant color is the first entry of its list.
    expect(db.exec(`SELECT texture FROM "${P}colors"`)[0]!.values.every(([texture]) => texture === null)).toBe(true);
    expect(rowsOf(db, "colors", ["id"])).toHaveLength(Object.keys(fixtureColors).length);
    const withColor = Object.values(loadProject(name).catalogVariants).filter((v) => v.colorId).length;
    expect(db.exec(`SELECT count(*) FROM "${P}catalog_variant_colors"`)[0]!.values).toEqual([[withColor]]);
  });
});
