import type { HistoryMeta } from "./history";

export interface Jump {
  action: "undo" | "redo";
  steps: number;
}

/**
 * What it takes to make `seq` the latest applied step: undo every applied step after it, or redo the
 * undone steps up to and including it. Null when it already is (or the step is unknown).
 */
export function jumpTo(entries: readonly Pick<HistoryMeta, "seq" | "undone">[], seq: number): Jump | null {
  const target = entries.find((e) => e.seq === seq);
  if (!target) return null;
  if (!target.undone) {
    const later = entries.filter((e) => e.seq > seq && !e.undone).length;
    return later > 0 ? { action: "undo", steps: later } : null;
  }
  return { action: "redo", steps: entries.filter((e) => e.seq <= seq && e.undone).length };
}

/** The command batches for a jump: undo and redo take at most 20 steps at a time (`history.undo`). */
export function jumpBatches(jump: Jump, max = 20): { command: "history.undo" | "history.redo"; args: { steps: number } }[] {
  const command = jump.action === "undo" ? "history.undo" : "history.redo";
  const batches: { command: typeof command; args: { steps: number } }[] = [];
  for (let left = jump.steps; left > 0; left -= max) batches.push({ command, args: { steps: Math.min(max, left) } });
  return batches;
}
