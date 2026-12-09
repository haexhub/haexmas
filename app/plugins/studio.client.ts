/** Starts the studio as soon as the window is up, so that the tools answer before any page was opened. */
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook("app:mounted", () => {
    useStudioStore()
      .initialize()
      .catch((error) => console.error("haex-mas could not start:", error));
  });
});
