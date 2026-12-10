import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const app = fileURLToPath(new URL("./app", import.meta.url));
const tests = fileURLToPath(new URL("./tests", import.meta.url));

export default defineConfig({
  // Tests import modules through the same alias as the app.
  resolve: {
    alias: { "~": app, "@": app, "~~/tests": tests },
  },
  test: {
    globals: true,
    environment: "node",
    include: ["app/**/*.test.ts", "tests/**/*.test.ts"],
    // `pnpm test:coverage` and CI. The logic (commands, geometry, checks, tools) must stay tested;
    // Vue components need a browser and are covered by the quickstart scenarios, not here.
    coverage: {
      provider: "v8",
      include: ["app/lib/**", "app/tools/**", "app/stores/**"],
      exclude: ["**/*.test.ts", "**/*.d.ts"],
      reporter: ["text-summary", "json-summary"],
      // Measured at 92 / 88 / 93 / 94 %; the floor sits a little below so a new untested
      // module fails CI, but ordinary refactoring does not.
      thresholds: { statements: 88, branches: 83, functions: 88, lines: 90 },
    },
  },
});
