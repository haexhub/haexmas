import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { tables } from "~/database/schemas";
import type { Statement } from "~/lib/document/patchSql";
import type { DocumentStore } from "~/lib/document/store";
import type { DocPatch, HistoryPatches } from "~/lib/document/types";

/** History scope for steps that belong to no project (catalog edits, deleted projects). */
export const CATALOG_SCOPE = "catalog";

/** Steps kept per scope (the spec asks for at least the last 200). */
export const HISTORY_LIMIT = 500;

export interface HistoryMeta {
  id: string;
  seq: number;
  authorKind: "user" | "agent" | "template";
  authorName: string;
  brief: string | null;
  description: string;
  undone: boolean;
  time: Date | null;
}

export interface NewStep {
  authorKind: HistoryMeta["authorKind"];
  authorName: string;
  brief?: string | null;
  description: string;
  patches: DocPatch[];
  inverse: DocPatch[];
}

/** A planned change of the log: its SQL, and what to remember once that SQL has run. */
export interface HistoryPlan {
  statements: Statement[];
  commit(): void;
}

const h = tables.history;

/**
 * The record of what changed (FR-048, FR-049). Steps are Immer patches with their inverse, kept
 * per project. The metadata is cached, the patches are read only when a step is undone or redone.
 */
export class HistoryLog {
  private readonly cache = new Map<string, HistoryMeta[]>();

  constructor(
    private readonly store: DocumentStore,
    private readonly newId: () => string,
  ) {}

  async list(scope: string): Promise<HistoryMeta[]> {
    const cached = this.cache.get(scope);
    if (cached) return cached;
    const rows = await this.store.storage.orm
      .select({
        id: h.id,
        seq: h.seq,
        authorKind: h.authorKind,
        authorName: h.authorName,
        brief: h.brief,
        description: h.description,
        undone: h.undone,
        time: h.createdAt,
      })
      .from(h)
      .where(eq(h.projectId, scope))
      .orderBy(asc(h.seq));
    this.cache.set(scope, rows);
    return rows;
  }

  async canUndo(scope: string): Promise<boolean> {
    return (await this.list(scope)).some((e) => !e.undone);
  }

  async canRedo(scope: string): Promise<boolean> {
    return (await this.list(scope)).some((e) => e.undone);
  }

  /** A new step: it discards every undone step (no redo after a new change) and trims old ones. */
  async planAppend(scope: string, step: NewStep): Promise<HistoryPlan & { entry: HistoryMeta }> {
    const entries = await this.list(scope);
    const discarded = entries.filter((e) => e.undone);
    const kept = entries.filter((e) => !e.undone);
    const seq = (kept.at(-1)?.seq ?? 0) + 1;
    const entry: HistoryMeta = {
      id: this.newId(),
      seq,
      authorKind: step.authorKind,
      authorName: step.authorName,
      brief: step.brief ?? null,
      description: step.description,
      undone: false,
      time: new Date(),
    };
    const after = [...kept, entry];
    const trimmed = after.slice(0, Math.max(0, after.length - HISTORY_LIMIT));

    const statements: Statement[] = [];
    const remove = [...discarded, ...trimmed].map((e) => e.id);
    if (remove.length > 0) statements.push(render(this.store.renderer().delete(h).where(inArray(h.id, remove))));
    statements.push(
      render(
        this.store.renderer().insert(h).values({
          id: entry.id,
          projectId: scope,
          seq,
          authorKind: entry.authorKind,
          authorName: entry.authorName,
          brief: entry.brief,
          description: entry.description,
          patch: { patches: step.patches, inverse: step.inverse } satisfies HistoryPatches,
          undone: false,
        }),
      ),
    );
    return {
      entry,
      statements,
      commit: () => this.cache.set(scope, after.slice(trimmed.length)),
    };
  }

  /** The patches of the steps an undo (latest first) or redo (earliest undone first) would apply. */
  async planStep(
    scope: string,
    action: "undo" | "redo",
    steps: number,
  ): Promise<HistoryPlan & { applied: HistoryMeta[]; patches: DocPatch[] }> {
    const entries = await this.list(scope);
    const pool = action === "undo" ? entries.filter((e) => !e.undone).reverse() : entries.filter((e) => e.undone);
    const chosen = pool.slice(0, Math.max(1, steps));
    if (chosen.length === 0) {
      return { applied: [], patches: [], statements: [], commit: () => undefined };
    }
    const rows = await this.store.storage.orm
      .select({ id: h.id, patch: h.patch })
      .from(h)
      .where(and(eq(h.projectId, scope), inArray(h.id, chosen.map((e) => e.id))))
      .orderBy(action === "undo" ? desc(h.seq) : asc(h.seq));
    const byId = new Map(rows.map((r) => [r.id, r.patch]));
    const patches = chosen.flatMap((e) => {
      const stored = byId.get(e.id);
      if (!stored) throw new Error(`History step ${e.id} has no patches.`);
      return action === "undo" ? stored.inverse : stored.patches;
    });
    const undone = action === "undo";
    return {
      applied: chosen,
      patches,
      statements: [
        render(
          this.store
            .renderer()
            .update(h)
            .set({ undone })
            .where(inArray(h.id, chosen.map((e) => e.id))),
        ),
      ],
      commit: () => {
        const ids = new Set(chosen.map((e) => e.id));
        this.cache.set(scope, entries.map((e) => (ids.has(e.id) ? { ...e, undone } : e)));
      },
    };
  }

  /** Drop the cache of a scope, for example after its project was deleted. */
  forget(scope: string): void {
    this.cache.delete(scope);
  }

  /** SQL that removes every step of a scope. */
  planClear(scope: string): Statement[] {
    return [render(this.store.renderer().delete(h).where(eq(h.projectId, scope)))];
  }
}

function render(query: { toSQL(): { sql: string; params: unknown[] } }): Statement {
  const { sql, params } = query.toSQL();
  return { sql, params };
}
