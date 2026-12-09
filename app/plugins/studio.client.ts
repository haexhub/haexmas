/** Starts the studio as soon as the window is up, so that the tools answer before any page was opened. */
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook("app:mounted", async () => {
    const studio = useStudioStore();
    try {
      // Development only: `?memory` runs on a database in memory, outside the vault, with a demo project.
      if (import.meta.dev && new URLSearchParams(location.search).has("memory")) {
        const { createMemoryServices, seedDemo } = await import("~/lib/studio/devMemory");
        const services = await createMemoryServices();
        await studio.startWith(services);
        const demo = await seedDemo(services);
        await studio.refreshProjects();
        console.info("haex-mas dev: demo project", demo);
        return;
      }
      await studio.initialize();
    } catch (error) {
      console.error("haex-mas could not start:", error);
    }
  });
});
