import { describe, expect, it } from "vitest";
import { runCommands, user } from "~~/tests/helpers/batch";
import { FIXTURE_PROJECT, loadProject } from "~~/tests/helpers/loadProject";
import { patchesToStatements } from "./patchSql";

/**
 * SC-010, the part a test can reach. Two devices that change different fields of the same row only merge without a loss
 * when every change is saved as a change of single columns: the vault merges column by column, so a change that wrote the
 * whole row would overwrite what the other device did to the other columns. This test checks that every command writes
 * only the columns it changes. The merging itself is the vault's, and only the scenario 6 of quickstart.md, with two real
 * devices, can check it.
 */

/** The columns a statement sets, without `updated_at`: the table sets that one itself on every update, so it says nothing about what the command changed. */
const columnsWritten = (sql: string): string[] =>
  [...(/ set (.*) where /i.exec(sql)?.[1] ?? "").matchAll(/"(\w+)" = \?/g)].map((m) => m[1]!).filter((c) => c !== "updated_at").sort();

/** The statements a batch of commands makes, for a document, as `[verb table, columns]`. */
function written(commands: { command: string; args: Record<string, unknown> }[], doc = loadProject("three-materials"), actor = user, idStart = 0) {
  const out = runCommands(commands, doc, actor, false, idStart);
  return { out, statements: patchesToStatements(out.patches, out.doc).map((s) => ({ verb: /^(insert|update|delete)/i.exec(s.sql)![1]!.toLowerCase(), table: /(?:into|update|from) "([^"]+)"/i.exec(s.sql)![1]!.split("__").at(-1)!, columns: columnsWritten(s.sql) })) };
}

describe("every change is a change of single columns (SC-010)", () => {
  const cases: [string, string, Record<string, unknown>, string, string[]][] = [
    ["rename a part", "part.update", { id: "ply", name: "Neu" }, "parts", ["name", "pose"]],
    ["hide a part", "part.update", { id: "ply", visible: false }, "parts", ["pose", "visible"]],
    ["move a part", "part.update", { id: "ply", place: { x: 30, y: 12 } }, "parts", ["pose", "x", "y"]],
    ["turn a part", "part.update", { id: "ply", rotation: 30 }, "parts", ["pose", "rotation"]],
    ["give a part a thickness", "part.update", { id: "ply", ownThickness: 2 }, "parts", ["own_thickness", "pose"]],
    ["lock a part", "part.lock", { ids: ["ply"], locked: true }, "parts", ["locked"]],
    ["rename a layer", "layer.update", { id: "mid", name: "Anders" }, "layers", ["name"]],
    ["change the thickness of a layer", "layer.update", { id: "mid", thickness: 5 }, "layers", ["thickness"]],
    ["change the grid of a project", "project.set_settings", { project: FIXTURE_PROJECT, grid: 10 }, "projects", ["grid"]],
    ["rename a project", "project.rename", { project: FIXTURE_PROJECT, name: "Anders" }, "projects", ["name"]],
    ["change the thickness of a material", "material.update", { id: "m-felt", defaultThickness: 5 }, "materials", ["default_thickness"]],
    ["change the sheet of a material", "material.update", { id: "m-felt", sheet: { width: 600, height: 300 } }, "materials", ["sheet_height", "sheet_width"]],
    ["change a color", "color.update", { id: "c1", value: "#112233" }, "colors", ["value"]],
  ];

  it.each(cases)("%s writes one update with only its columns", (_name, command, args, table, columns) => {
    const { statements } = written([{ command, args }]);
    const updates = statements.filter((s) => s.table === table);
    expect(updates.map((s) => s.verb)).toEqual(["update"]);
    expect(updates[0]!.columns).toEqual(columns);
    // Nothing else is written: no insert, no delete, no other row.
    expect(statements.filter((s) => s.table !== table)).toEqual([]);
  });

  it("an object changes by its columns too, and its parts by theirs", () => {
    const grouped = written([{ command: "object.group", args: { parts: ["ply", "felt"], name: "Zwei" } }]);
    const doc = grouped.out.doc;
    const { statements } = written([{ command: "object.update", args: { id: Object.keys(doc.objects)[0]!, name: "Neu" } }], doc, user, 1000);
    expect(statements).toEqual([{ verb: "update", table: "objects", columns: ["name"] }]);
  });

  it("a command that places a part inserts a whole new row and updates no existing one", () => {
    const doc = loadProject("three-materials");
    doc.catalogItems.i1 = { id: "i1", itemKind: "part", name: "Wand", partKind: "plate", contour: doc.parts.ply!.fassung.contour, width: 40, height: 30, preview: "", originKind: "hand", originSource: null, originAuthor: null, originLicense: null, originAgent: null, originBrief: null, templateKey: null, revision: 1 };
    const { statements } = written([{ command: "part.place", args: { project: FIXTURE_PROJECT, item: "i1", variant: "v-m-ply", layer: "back", place: { x: 10, y: 10 } } }], doc);
    expect(statements.map((s) => `${s.verb} ${s.table}`)).toEqual(["insert parts"]);
  });

  it("no command of the interface rewrites a row it only changes: whole-row updates are only for rows the command made itself", () => {
    // A whole-row update shows as an update that sets every column of the table. None of the cases above does, and neither does this scenario of several edits at once.
    const { statements } = written([
      { command: "part.update", args: { id: "ply", name: "A", place: { x: 1, y: 2 } } },
      { command: "part.update", args: { id: "acrylic", visible: false } },
      { command: "layer.update", args: { id: "back", name: "B", gap: 1 } },
    ]);
    for (const s of statements) expect(s.verb).toBe("update");
    expect(statements.find((s) => s.table === "parts")).toBeTruthy();
    for (const s of statements) expect(s.columns.length).toBeLessThan(12);
  });
});
