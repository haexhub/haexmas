import { applyPatches, type Patch } from "immer";
import { patchesToStatements } from "~/lib/document/patchSql";
import type { DocumentStore } from "~/lib/document/store";
import type { Doc, DocPatch } from "~/lib/document/types";
import { CATALOG_SCOPE, type HistoryLog } from "~/lib/history/history";
import { applyBatch, type BatchCommand, type BatchResult } from "./applyBatch";
import { CommandError, invalid } from "./errors";
import { HISTORY_COMMANDS } from "./handlers/history";
import type { Actor, CommandRegistry } from "./registry";

export interface RunInput {
  commands: readonly BatchCommand[];
  actor: Actor;
  /** Project id whose history receives the step; catalog edits and the like use the catalog scope. */
  scope?: string;
  allowDestructive?: boolean;
}

export interface RunOutput {
  results: BatchResult[];
  /** Sequence number of the new history step, null when nothing was recorded. */
  historySeq: number | null;
  /** Number of SQL statements written for the document. */
  changed: number;
  scope: string;
}

const MAX_STEPS = 20;

/** What a finished run tells its watchers: who ran what, and what came of it. */
export interface RunEvent {
  input: RunInput;
  output: RunOutput;
}

/**
 * One call = check, run, write, record: the way every change reaches the document, from the
 * interface and from tools alike (FR-031). Runs are queued, so two never interleave.
 */
export class CommandRunner {
  constructor(
    private readonly store: DocumentStore,
    readonly registry: CommandRegistry,
    private readonly log: HistoryLog,
    private readonly newId: () => string,
  ) {}

  private readonly watchers = new Set<(event: RunEvent) => void>();

  /** Calls `watcher` after every run that changed the document or the history, from any caller. Returns the way to stop. */
  onRun(watcher: (event: RunEvent) => void): () => void {
    this.watchers.add(watcher);
    return () => this.watchers.delete(watcher);
  }

  async run(input: RunInput): Promise<RunOutput> {
    // What the user holds in his hand wins: an agent's change to it waits for the release, then goes on top.
    if (input.actor.kind === "agent" && this.store.heldIds.length > 0) {
      const text = JSON.stringify(input.commands);
      await this.store.untilReleased(this.store.heldIds.filter((id) => text.includes(id)));
    }
    const output = await this.store.enqueue(() => this.runNow(input));
    if (output.historySeq !== null || output.changed > 0) for (const watcher of this.watchers) watcher({ input, output });
    return output;
  }

  private async runNow(input: RunInput): Promise<RunOutput> {
    const scope = input.scope ?? CATALOG_SCOPE;
    const history = input.commands.filter((c) => (HISTORY_COMMANDS as readonly string[]).includes(c.command));
    if (history.length > 0) {
      if (input.commands.length !== 1) {
        throw invalid("history.undo and history.redo must be the only command of a batch.", "commands");
      }
      return this.undoRedo(input, scope, history[0]!);
    }

    const outcome = applyBatch(this.store.doc, this.registry, input, { newId: this.newId });
    if (outcome.patches.length === 0) return { results: outcome.results, historySeq: null, changed: 0, scope };

    const removedProjects = outcome.patches
      .filter((p) => p.op === "remove" && p.path.length === 2 && p.path[0] === "projects")
      .map((p) => String(p.path[1]));
    // A deleted project takes its history with it, so its own deletion is recorded in the catalog scope.
    const stepScope = removedProjects.includes(scope) ? CATALOG_SCOPE : scope;

    const docStatements = patchesToStatements(outcome.patches, outcome.doc);
    const clear = removedProjects.flatMap((id) => this.log.planClear(id));
    const plan = await this.log.planAppend(stepScope, {
      authorKind: input.actor.kind,
      authorName: input.actor.name,
      brief: input.actor.brief,
      description: describe(outcome.results),
      patches: outcome.patches,
      inverse: outcome.inverse,
    });

    await this.store.write([...docStatements, ...clear, ...plan.statements]);
    this.store.doc = outcome.doc;
    removedProjects.forEach((id) => this.log.forget(id));
    plan.commit();
    return { results: outcome.results, historySeq: plan.entry.seq, changed: docStatements.length, scope: stepScope };
  }

  private async undoRedo(input: RunInput, scope: string, entry: BatchCommand): Promise<RunOutput> {
    this.registry.validateArgs(entry.command, entry.args ?? {});
    const requested = (entry.args as { steps?: number } | undefined)?.steps ?? 1;
    if (requested < 1 || requested > MAX_STEPS) {
      throw invalid(`steps must be between 1 and ${MAX_STEPS}.`, "commands[0].args.steps");
    }
    const action = entry.command === "history.undo" ? "undo" : "redo";
    const plan = await this.log.planStep(scope, action, requested);
    const result: BatchResult = { command: entry.command, ok: true, ids: plan.applied.map((e) => e.id), summary: "" };
    if (plan.applied.length === 0) {
      result.summary = action === "undo" ? "Nothing to undo." : "Nothing to redo.";
      return { results: [result], historySeq: null, changed: 0, scope };
    }

    let next: Doc;
    try {
      next = applyPatches(this.store.doc, plan.patches as Patch[]) as Doc;
    } catch (error) {
      throw new CommandError({
        code: "conflict",
        message: `The step cannot be ${action === "undo" ? "undone" : "redone"} because the document has changed since: ${(error as Error).message}`,
      });
    }
    const docStatements = patchesToStatements(plan.patches as DocPatch[], next);
    await this.store.write([...docStatements, ...plan.statements]);
    this.store.doc = next;
    plan.commit();
    result.summary = plan.applied.map((e) => e.description).join("; ");
    return { results: [result], historySeq: null, changed: docStatements.length, scope };
  }
}

function describe(results: readonly BatchResult[]): string {
  const text = results.map((r) => r.summary || r.command).join("; ");
  return text.length > 200 ? `${text.slice(0, 197)}...` : text;
}
