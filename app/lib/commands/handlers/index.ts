import type { CommandDef } from "../registry";
import { CommandRegistry } from "../registry";
import { historyCommands } from "./history";
import { layerCommands } from "./layer";
import { projectCommands } from "./project";

/** Every command of the extension. Each task that adds handlers appends its list here. */
export const allCommands: CommandDef[] = [...projectCommands, ...layerCommands, ...historyCommands];

export function createRegistry(): CommandRegistry {
  const registry = new CommandRegistry();
  for (const def of allCommands) registry.register(def);
  return registry;
}
