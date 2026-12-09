import type { ToolDepsFn, ToolHandlers, ToolRegistrar } from "./context";

/**
 * The handlers of every tool haex-mas offers the agent, by the name the manifest declares them
 * under (`haextension/manifest.json`, `tools`). `manifest.test.ts` keeps both lists equal. Each
 * tool file adds its handlers here as `...createXTools(deps)`.
 */
export const createTools = (deps: ToolDepsFn): ToolHandlers => {
  void deps;
  return {};
};

/** Registers every handler with the vault (`client.tools.register`). Returns one function that removes them all. */
export function registerTools(registrar: ToolRegistrar, handlers: ToolHandlers): () => void {
  const removers = Object.entries(handlers).map(([name, handler]) => registrar.register(name, handler));
  return () => removers.forEach((remove) => remove());
}
