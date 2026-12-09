import { CommandError } from "../errors";
import type { CommandDef } from "../registry";

export const HISTORY_COMMANDS = ["history.undo", "history.redo"] as const;

const steps = {
  type: "integer",
  description: "How many steps, default 1, at most 20.",
} as const;

/**
 * Undo and redo act on the history, not on a document draft, so the runner (`run.ts`) carries
 * them out. They are registered here so that they are described and validated like every command.
 */
const handledByRunner = (): never => {
  throw new CommandError({
    code: "invalid_input",
    message: "history.undo and history.redo must be the only command of a batch.",
    path: "command",
  });
};

export const historyCommands: CommandDef[] = [
  {
    name: "history.undo",
    effect: "change",
    actors: "both",
    description: { de: "Nimmt die letzten Schritte zurück", en: "Undoes the latest steps" },
    input: { type: "object", properties: { steps } },
    run: handledByRunner,
  },
  {
    name: "history.redo",
    effect: "change",
    actors: "both",
    description: { de: "Stellt zurückgenommene Schritte wieder her", en: "Redoes steps that were undone" },
    input: { type: "object", properties: { steps } },
    run: handledByRunner,
  },
];
