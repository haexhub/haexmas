import { createRegistry } from "~/lib/commands/handlers";
import { CommandRunner } from "~/lib/commands/run";
import { DocumentStore } from "~/lib/document/store";
import { HistoryLog } from "~/lib/history/history";
import { createTools } from "~/tools";
import { createTestStorage } from "./testDb";

const signal = new AbortController().signal;

export type Answer = { ok: boolean; [key: string]: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

/** The real stack behind the tools: sql.js database, store, history, runner. Ids are `id1`, `id2`, ... */
export async function toolFixture() {
  let n = 0;
  const newId = () => `id${++n}`;
  const store = new DocumentStore(await createTestStorage());
  const history = new HistoryLog(store, newId);
  const runner = new CommandRunner(store, createRegistry(), history, newId);
  const tools = createTools(async () => ({ store, runner, history }));
  const call = async (name: string, input: Record<string, unknown> = {}): Promise<Answer> => {
    const handler = tools[name];
    if (!handler) throw new Error(`no tool ${name}`);
    return JSON.parse(await handler(input, { signal }));
  };
  /** A change by an agent; returns the answer. */
  const apply = (commands: unknown[], extra: Record<string, unknown> = {}) =>
    call("apply_commands", { agent: "Claude", brief: "Test", commands, ...extra });
  return { store, runner, history, tools, call, apply };
}
