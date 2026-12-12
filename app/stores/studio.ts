import { toast } from "vue-sonner";
import type { BatchCommand } from "~/lib/commands/applyBatch";
import { CommandError } from "~/lib/commands/errors";
import type { RunEvent, RunOutput } from "~/lib/commands/run";
import { listProjects, type ProjectSummary } from "~/lib/document/projectList";
import { emptyDoc, type Doc } from "~/lib/document/types";
import { CATALOG_SCOPE } from "~/lib/history/history";
import { createServices, startServices, type Services } from "~/lib/studio/services";
import { createTools, registerTools } from "~/tools";

type Phase = "starting" | "ready" | "failed";

const USER = { kind: "user", name: "" } as const;

/**
 * The window's one set of services (document, history, runner) and what the interface needs from
 * them: the document as a reactive value, running commands as the user, history state. Agents
 * reach the same services through the tools, so what they change shows here at once.
 */
export const useStudioStore = defineStore("studio", () => {
  const vault = useHaexVaultStore();

  const doc = shallowRef<Doc>(emptyDoc());
  const phase = ref<Phase>("starting");
  const failure = ref<string | null>(null);
  const projects = ref<ProjectSummary[]>([]);
  const projectThumbnailRevisions = ref<Record<string, number>>({});
  const catalogThumbnailRevision = ref(0);
  /** The latest run by someone else (an agent): the interface shows a notice for it. */
  const lastRun = shallowRef<RunEvent | null>(null);

  /** The project the editor shows, the parts and objects selected in it, and the layer new parts go on. */
  const activeProject = ref<string | null>(null);
  const selection = ref<string[]>([]);
  const activeLayer = ref<string | null>(null);
  /** The object the user went into with a double click: its parts are selected one by one until Esc or a click elsewhere. */
  const entered = ref<string | null>(null);
  /** The place of a finding the user clicked: the view goes there and marks it (FR-064). `n` makes the same place show again. */
  const marker = ref<{ x: number; y: number; n: number } | null>(null);
  const showAt = (x: number, y: number): void => void (marker.value = { x, y, n: (marker.value?.n ?? 0) + 1 });
  const history = ref({ canUndo: false, canRedo: false });

  let services: Services | null = null;
  let starting: Promise<void> | null = null;
  let ready: (value: Services) => void = () => undefined;
  const whenReady = new Promise<Services>((resolve) => (ready = resolve));

  const need = (): Services => {
    if (!services) throw new Error("The studio is not started yet.");
    return services;
  };

  const initialize = (): Promise<void> => (starting ??= start());

  /** Makes `created` the window's services: starts them and follows their document. */
  async function attach(created: Services): Promise<void> {
    await startServices(created);
    created.store.subscribe((next) => (doc.value = next));
    created.runner.onRun((event) => {
      lastRun.value = event;
      if (event.output.changed > 0) {
        if (event.output.scope === CATALOG_SCOPE) catalogThumbnailRevision.value += 1;
        else {
          projectThumbnailRevisions.value = {
            ...projectThumbnailRevisions.value,
            [event.output.scope]: (projectThumbnailRevisions.value[event.output.scope] ?? 0) + 1,
          };
        }
      }
      void refreshProjects();
      void refreshHistory();
    });
    doc.value = created.store.doc;
    services = created;
    ready(created);
    await refreshProjects();
    phase.value = "ready";
  }

  async function start(): Promise<void> {
    try {
      await vault.initializeAsync();
      const created = createServices(vault.docStorage());
      // Tools may be called before any page was opened; they wait here until the services are up.
      registerTools(vault.client.tools, createTools(async () => ({ ...(await whenReady) })));
      await attach(created);
    } catch (error) {
      phase.value = "failed";
      failure.value = error instanceof Error ? error.message : String(error);
      throw error;
    }
  }

  const scopeOf = (): string => activeProject.value ?? CATALOG_SCOPE;

  async function refreshHistory(): Promise<void> {
    if (!services) return;
    const scope = scopeOf();
    history.value = { canUndo: await services.history.canUndo(scope), canRedo: await services.history.canRedo(scope) };
  }

  function select(ids: string[]): void {
    selection.value = ids;
    if (entered.value && !ids.some((id) => id === entered.value || doc.value.parts[id]?.objectId === entered.value)) entered.value = null;
  }

  async function undo(): Promise<void> {
    await run([{ command: "history.undo" }], scopeOf());
  }

  async function redo(): Promise<void> {
    await run([{ command: "history.redo" }], scopeOf());
  }

  async function refreshProjects(): Promise<void> {
    projects.value = await listProjects(need().store.storage);
  }

  function thumbnailVersion(id: string, updatedAt: string | null): string {
    return `${updatedAt ?? ""}:${catalogThumbnailRevision.value}:${projectThumbnailRevisions.value[id] ?? 0}`;
  }

  /** Runs commands as the user. A refused command changes nothing; the reason goes to a toast and is thrown on. */
  async function run(commands: BatchCommand[], scope: string = CATALOG_SCOPE): Promise<RunOutput> {
    try {
      return await need().runner.run({ actor: USER, scope, commands });
    } catch (error) {
      if (error instanceof CommandError) toast.error(error.message);
      throw error;
    }
  }

  /** The user takes parts in hand: agent changes to them wait until `releaseParts` (Edge Case "Agent ändert, während der Nutzer zieht"). */
  const holdParts = (ids: string[]): void => need().store.hold(ids);
  const releaseParts = (ids: string[]): void => need().store.release(ids);

  async function openProject(id: string): Promise<boolean> {
    const { store } = need();
    const found = await store.enqueue(async () => (store.doc.projects[id] ? true : store.loadProject(id)));
    if (found) {
      activeProject.value = id;
      selection.value = [];
      activeLayer.value = null;
      entered.value = null;
      marker.value = null;
      await refreshHistory();
    }
    return found;
  }

  function closeProject(id: string): void {
    if (activeProject.value === id) {
      activeProject.value = null;
      selection.value = [];
    }
    const { store } = need();
    void store.enqueue(async () => store.unloadProject(id));
  }

  return {
    doc,
    phase,
    failure,
    projects,
    lastRun,
    activeProject,
    selection,
    activeLayer,
    entered,
    marker,
    showAt,
    history,
    initialize,
    refreshProjects,
    thumbnailVersion,
    refreshHistory,
    select,
    undo,
    redo,
    run,
    holdParts,
    releaseParts,
    openProject,
    closeProject,
    services: need,
  };
});
