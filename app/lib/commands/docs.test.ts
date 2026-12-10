import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { allCommands } from "./handlers";

/**
 * `contracts/commands.md` is the description the interface and the agents are held to (FR-040). This test reads its tables
 * and the registry and reports every difference in name, effect or actor.
 */

const DOC = readFileSync(join(__dirname, "../../../specs/001-studio-foundation/contracts/commands.md"), "utf8");

/** Commands the document lists that are not entries of the registry, each with the reason the document gives. */
const NOT_IN_REGISTRY: Record<string, string> = {
  "project.list": "a query on the database, not on a loaded document (see the row in commands.md)",
};

interface Row {
  name: string;
  effect: string;
  actors: string;
}

/** The rows of the tables: name, effect, actors. `**user**` and `both (Bestätigung)` count as `user` and `both`. */
function tableRows(text: string): Row[] {
  return text.split("\n").flatMap((line) => {
    const cells = line.split("|").map((c) => c.trim());
    const name = /^([a-z]+\.[a-z_]+)$/.exec(cells[1] ?? "")?.[1];
    if (!name || cells.length < 5) return [];
    return [{ name, effect: cells[2]!, actors: cells[3]!.replace(/\*/g, "").split(" ")[0]! }];
  });
}

const rows = tableRows(DOC);
const byName = new Map(rows.map((r) => [r.name, r]));

describe("contracts/commands.md against the registry", () => {
  it("lists each command once", () => {
    expect(rows.map((r) => r.name).filter((name, i, all) => all.indexOf(name) !== i)).toEqual([]);
  });

  it("describes every command of the registry that changes something", () => {
    const missing = allCommands.filter((c) => c.effect !== "read" && !byName.has(c.name)).map((c) => c.name);
    expect(missing).toEqual([]);
  });

  it("names every read command of the registry in the section on reading", () => {
    const reading = DOC.slice(DOC.indexOf("## Lesen"), DOC.indexOf("## Ergebnisform"));
    const missing = allCommands.filter((c) => c.effect === "read" && !byName.has(c.name) && !reading.includes(`\`${c.name}\``)).map((c) => c.name);
    expect(missing).toEqual([]);
  });

  it("lists no command the registry does not have, except the documented ones", () => {
    const known = new Set(allCommands.map((c) => c.name));
    expect(rows.map((r) => r.name).filter((name) => !known.has(name) && !(name in NOT_IN_REGISTRY))).toEqual([]);
  });

  it("agrees with the registry on effect and actors", () => {
    const wrong = allCommands.flatMap((c) => {
      const row = byName.get(c.name);
      if (!row) return [];
      return row.effect === c.effect && row.actors === c.actors ? [] : [`${c.name}: document ${row.effect}/${row.actors}, registry ${c.effect}/${c.actors}`];
    });
    expect(wrong).toEqual([]);
  });

  it("allows only the user alone to lock (the documented exception to FR-040)", () => {
    expect(allCommands.filter((c) => c.actors !== "both").map((c) => c.name).sort()).toEqual(["object.lock", "part.lock"]);
  });

  it("keeps the exceptions in the document themselves honest", () => {
    for (const name of Object.keys(NOT_IN_REGISTRY)) expect(byName.has(name), `${name} is no longer in the document`).toBe(true);
  });
});
