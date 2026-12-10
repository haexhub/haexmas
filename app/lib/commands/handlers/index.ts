import type { CommandDef } from "../registry";
import { CommandRegistry } from "../registry";
import { catalogCommands } from "./catalog";
import { exampleCommands } from "./example";
import { catalogObjectCommands } from "./catalogObject";
import { colorCommands } from "./color";
import { historyCommands } from "./history";
import { layerCommands } from "./layer";
import { materialCommands } from "./material";
import { sourceCommands } from "./source";
import { tagCommands } from "./tag";
import { variantCommands } from "./variant";
import { partCommands } from "./part";
import { partEditCommands } from "./partEdit";
import { objectCommands } from "./object";
import { projectCommands } from "./project";
import { readCommands } from "./read";
import { templateCommands } from "./template";

/** Every command of the extension. Each task that adds handlers appends its list here. */
export const allCommands: CommandDef[] = [
  ...projectCommands,
  ...layerCommands,
  ...catalogCommands,
  ...partCommands,
  ...partEditCommands,
  ...objectCommands,
  ...catalogObjectCommands,
  ...colorCommands,
  ...materialCommands,
  ...variantCommands,
  ...sourceCommands,
  ...tagCommands,
  ...templateCommands,
  ...exampleCommands(() => allCommands),
  ...historyCommands,
  ...readCommands(() => allCommands),
];

export function createRegistry(): CommandRegistry {
  const registry = new CommandRegistry();
  for (const def of allCommands) registry.register(def);
  return registry;
}
