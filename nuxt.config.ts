import tailwindcss from "@tailwindcss/vite";

export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devServer: { port: 4013 },
  devtools: { enabled: false },

  extends: ["@haex-space/ui"],

  // Components keep the name of their file: `components/studio/CatalogPanel.vue` is <CatalogPanel>,
  // not <StudioCatalogPanel>. app/lib/componentResolve.test.ts checks every tag against this.
  components: [{ path: "~/components/studio", pathPrefix: false }],

  vue: {
    runtimeCompiler: false,
  },

  modules: [
    "@nuxt/eslint",
    "shadcn-nuxt",
    "@nuxtjs/i18n",
    "@pinia/nuxt",
    "@nuxtjs/color-mode",
    "@nuxt/icon",
    "@haex-space/vault-sdk/nuxt",
  ],

  colorMode: {
    classSuffix: "",
  },

  css: ["~/assets/css/tailwind.css"],

  ssr: false,

  imports: {
    dirs: ["composables/**", "stores/**"],
  },

  i18n: {
    strategy: "no_prefix",
    defaultLocale: "de",
    locales: [
      { code: "de", language: "de-DE", isCatchallLocale: true, file: "de.json" },
      { code: "en", language: "en-EN", file: "en.json" },
    ],
    restructureDir: "app/i18n",
    langDir: "locales",
    types: "composition",
  },

  router: {
    options: {
      hashMode: true,
    },
  },

  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: {
      include: ["@vueuse/core"],
    },
  },
});
