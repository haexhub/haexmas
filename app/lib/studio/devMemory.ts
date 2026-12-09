import initSqlJs from "sql.js/dist/sql-wasm.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import { sqlJsStorage } from "~/lib/document/sqljsStorage";
import { createServices, type Services } from "./services";

const migrationFiles = import.meta.glob("../../database/migrations/*.sql", { query: "?raw", import: "default", eager: true });

/**
 * Development only (`?memory` in the address): the studio on a database in the browser's memory,
 * so that the interface can be tried outside the vault. Nothing is kept. Not part of the bundle
 * that ships: it is imported only behind `import.meta.dev`.
 */
export async function createMemoryServices(): Promise<Services> {
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  const migrations = Object.entries(migrationFiles)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([, sql]) => sql as string);
  return createServices(sqlJsStorage(new SQL.Database(), migrations));
}

/** A small project to look at: an arch from the template with a house and two trees in front. */
export async function seedDemo(services: Services): Promise<string> {
  const run = (commands: { command: string; args?: unknown }[]) =>
    services.runner.run({ actor: { kind: "user", name: "" }, commands });
  const made = await run([
    { command: "project.create", args: { name: "Demo Schwibbogen" } },
    { command: "layer.create", args: { project: { ref: "#0.ids[0]" }, name: "Hinten", thickness: 4 } },
    { command: "layer.create", args: { project: { ref: "#0.ids[0]" }, name: "Mitte", thickness: 4, gap: 3 } },
    { command: "layer.create", args: { project: { ref: "#0.ids[0]" }, name: "Vorn", thickness: 4, gap: 3 } },
    { command: "template.instantiate", args: { project: { ref: "#0.ids[0]" }, template: "schwibbogen", params: { width: 600, height: 400 } } },
  ]);
  const project = made.results[0]!.ids[0]!;
  const layers = [1, 2, 3].map((i) => made.results[i]!.ids[0]!);
  await services.runner.run({
    actor: { kind: "user", name: "" },
    scope: project,
    commands: [
      { command: "catalog.create_part", args: { name: "Haus", tags: ["Haus"], polygon: [[0, 0], [60, 0], [60, 40], [30, 62], [0, 40]], variant: { material: "default-material-sperrholz", color: "default-color-rot" } } },
      { command: "catalog.create_part", args: { name: "Tanne", tags: ["Baum", "Tanne"], polygon: [[0, 0], [30, 0], [30, 10], [50, 10], [25, 60], [0, 10], [20, 10]], variant: { material: "default-material-acryl-klar", color: "default-color-gruen" } } },
      { command: "part.place", args: { project, item: { ref: "#0.ids[0]" }, layer: layers[1], place: { template: made.results[4]!.ids[0], anchor: "arch-center", baseline: 40 } } },
      { command: "part.place", args: { project, item: { ref: "#1.ids[0]" }, layer: layers[2], place: { relativeTo: { ref: "#2.ids[0]" }, edge: "right", offset: 10 } } },
    ],
  });
  return project;
}
