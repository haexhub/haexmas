import { readFileSync } from "node:fs";
import { join } from "node:path";
import initSqlJs from "sql.js";
import { describe, expect, it } from "vitest";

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
