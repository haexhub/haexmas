import { applyBatch, type BatchCommand } from "~/lib/commands/applyBatch";
import { createRegistry } from "~/lib/commands/handlers";
import type { Actor } from "~/lib/commands/registry";
import { emptyDoc, type Doc } from "~/lib/document/types";

export const user: Actor = { kind: "user", name: "" };
export const agent: Actor = { kind: "agent", name: "Claude", brief: "Test" };

/** Runs commands of the real registry against `doc` with predictable ids (`id1`, `id2`, ...). */
export function runCommands(commands: BatchCommand[], doc: Doc = emptyDoc(), actor: Actor = user, allowDestructive = false, idStart = 0) {
  let n = idStart;
  return applyBatch(doc, createRegistry(), { commands, actor, allowDestructive }, { newId: () => `id${++n}` });
}
