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
  /** The latest run by someone else (an agent): the interface shows a notice for it. */
  const lastRun = shallowRef<RunEvent | null>(null);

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
      void refreshProjects();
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

  /** For the development mode outside the vault: use services that were built on another storage. */
  function startWith(created: Services): Promise<void> {
    starting = attach(created);
    return starting;
  }

  async function refreshProjects(): Promise<void> {
    projects.value = await listProjects(need().store.storage);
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

  async function openProject(id: string): Promise<boolean> {
    const { store } = need();
    return store.enqueue(async () => (store.doc.projects[id] ? true : store.loadProject(id)));
  }

  function closeProject(id: string): void {
    const { store } = need();
    void store.enqueue(async () => store.unloadProject(id));
  }

  return { doc, phase, failure, projects, lastRun, initialize, startWith, refreshProjects, run, openProject, closeProject, services: need };
});
