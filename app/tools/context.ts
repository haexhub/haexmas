import type { CommandRunner } from "~/lib/commands/run";
import { CommandError, type CommandErrorInfo } from "~/lib/commands/errors";
import { MAX_ANSWER_BYTES } from "~/lib/commands/limits";
import type { DocumentStore } from "~/lib/document/store";
import type { HistoryLog } from "~/lib/history/history";

/**
 * What every tool shares (contracts/tools.md): the handler shape, the answer and error form and
 * the size limit. A tool gets the stores through a `deps()` function that waits until the
 * extension has started, because the host can call a tool before any page was opened.
 */

/** What the SDK calls a handler: the input already fits the schema declared in the manifest. */
export type ToolHandler = (
  input: Record<string, unknown>,
  context: { signal: AbortSignal },
) => Promise<string>;

export type ToolHandlers = Record<string, ToolHandler>;

/** What the tools need from the app. Each tool file names the part it uses. */
export interface ToolDeps {
  store: DocumentStore;
  runner: CommandRunner;
  history: HistoryLog;
}

export type ToolDepsFn = () => Promise<ToolDeps>;

export { MAX_ANSWER_BYTES };

/** The longest text of an unexpected error. */
const MAX_ERROR_TEXT = 300;

export type ToolAnswer = { ok: true } & Record<string, unknown>;
export type ToolFailure = { ok: false; error: CommandErrorInfo };

export const failure = (error: CommandErrorInfo): ToolFailure => ({ ok: false, error });

const byteLength = (text: string): number => new TextEncoder().encode(text).length;

/** The answer as JSON text, or the `too_large` error when it exceeds the limit. */
export function encodeAnswer(answer: ToolAnswer | ToolFailure): string {
  const text = JSON.stringify(answer);
  if (byteLength(text) <= MAX_ANSWER_BYTES) return text;
  return JSON.stringify(
    failure({
      code: "too_large",
      message: `The answer would exceed ${MAX_ANSWER_BYTES / 1024} KiB. Ask for a smaller section: fewer ids, a region, or a page (limit and offset).`,
    }),
  );
}

/**
 * Wraps a tool: its return value becomes the `{ ok: true, ... }` answer, a `CommandError` becomes
 * the `{ ok: false, error }` answer (nothing was changed, FR-034). Any other error is rethrown
 * with a short text, so the host reports it as a tool error.
 */
export function defineTool(
  run: (input: Record<string, unknown>, context: { signal: AbortSignal }) => Promise<Record<string, unknown>>,
): ToolHandler {
  return async (input, context) => {
    try {
      return encodeAnswer({ ok: true, ...(await run(input, context)) });
    } catch (error) {
      if (error instanceof CommandError) return encodeAnswer(failure(error.toJSON()));
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(message.slice(0, MAX_ERROR_TEXT), { cause: error });
    }
  };
}

/** The part of `client.tools` that registering needs. */
export interface ToolRegistrar {
  register(name: string, handler: ToolHandler): () => void;
}
