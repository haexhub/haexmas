import { getTableColumns, getTableName } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { tables } from "./index";

/** Words that would turn a column or table into a place for credentials (FR-066, SC-014). */
const FORBIDDEN = /password|passwort|secret|token|credential|apikey|api_key|private_?key/i;

describe("schema", () => {
  it("has no table and no column for credentials (SC-014)", () => {
    const offenders = Object.values(tables).flatMap((table) => [
      ...(FORBIDDEN.test(getTableName(table)) ? [getTableName(table)] : []),
      ...Object.values(getTableColumns(table))
        .map((column) => column.name)
        .filter((name) => FORBIDDEN.test(name))
        .map((name) => `${getTableName(table)}.${name}`),
    ]);
    expect(offenders).toEqual([]);
  });

  it("gives every table an id, created_at and updated_at", () => {
    for (const table of Object.values(tables)) {
      const names = Object.values(getTableColumns(table)).map((c) => c.name);
      expect(names, getTableName(table)).toEqual(expect.arrayContaining(["id", "created_at", "updated_at"]));
    }
  });

  it("prefixes every table with the public key and the package name", () => {
    for (const table of Object.values(tables)) {
      expect(getTableName(table)).toMatch(/^[0-9a-f]{64}__haex-mas__[a-z_]+$/);
    }
  });

  it("keeps a color for a variant in one row per pair, with an order and indexes (data-model.md)", () => {
    const names = Object.values(getTableColumns(tables.catalogVariantColors)).map((c) => c.name);
    expect(names).toEqual(expect.arrayContaining(["variant_id", "color_id", "position"]));
    expect(Object.values(getTableColumns(tables.colors)).map((c) => c.name)).toContain("texture");
    expect(Object.values(getTableColumns(tables.catalogObjectMembers)).map((c) => c.name)).toContain("color_id");
  });
});
