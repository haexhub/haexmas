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
  },
});
