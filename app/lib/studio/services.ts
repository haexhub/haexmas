import { createRegistry } from "~/lib/commands/handlers";
import { CommandRunner } from "~/lib/commands/run";
import { DocumentStore, type DocStorage } from "~/lib/document/store";
import { HistoryLog } from "~/lib/history/history";
import { initGeometry } from "~/lib/geometry/clipperAdapter";

/** The pieces behind every change: the document image, its history, the runner. One set per window. */
export interface Services {
  store: DocumentStore;
  history: HistoryLog;
  runner: CommandRunner;
}

export function createServices(storage: DocStorage, newId: () => string = () => crypto.randomUUID()): Services {
  const store = new DocumentStore(storage);
  const history = new HistoryLog(store, newId);
  const runner = new CommandRunner(store, createRegistry(), history, newId);
  return { store, history, runner };
}

/**
 * Starts what the services need before the first command: the geometry library, the catalog in
 * memory, and the bundled materials and colors when the catalog is still empty (FR-010).
 */
export async function startServices(services: Services): Promise<void> {
  await initGeometry();
  await services.store.loadCatalog();
  await services.runner.run({ actor: { kind: "user", name: "" }, commands: [{ command: "catalog.seed_defaults" }] });
}
