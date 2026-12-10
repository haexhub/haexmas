import type { BatchCommand } from "~/lib/commands/applyBatch";
import type { Target } from "./selection";
import { moveBy, round2, type Resolved } from "./transform";

/** The commands behind the editor's mouse and key actions. Each action is one batch, so it is one step in the history (FR-053). */

const updateOf = (kind: Target["kind"]) => (kind === "object" ? "object.update" : "part.update");

export const moveCommands = (moves: readonly Target[]): BatchCommand[] =>
  moves.map(({ kind, id, x, y }) => ({ command: updateOf(kind), args: { id, place: { x: round2(x), y: round2(y) } } }));

/** Moves parts and objects by an offset, as the arrow keys and a drag do. */
export const nudgeCommands = (targets: readonly Target[], dx: number, dy: number): BatchCommand[] =>
  moveCommands(targets.map((t) => ({ ...t, ...moveBy(t, dx, dy) })));

export const resizeCommand = (id: string, r: Pick<Resolved, "x" | "y" | "width" | "height">): BatchCommand => ({
  command: "part.update",
  args: { id, place: { x: r.x, y: r.y }, size: { width: r.width, height: r.height } },
});

/** An object only scales as a whole and evenly (FR-054). */
export const scaleObjectCommand = (id: string, r: Pick<Resolved, "x" | "y" | "scaleX">): BatchCommand => ({
  command: "object.update",
  args: { id, scale: Math.round(r.scaleX * 1e6) / 1e6, place: { x: r.x, y: r.y } },
});

export const rotateCommand = (id: string, rotation: number, kind: Target["kind"] = "part"): BatchCommand => ({ command: updateOf(kind), args: { id, rotation } });

export const deleteCommands = (targets: readonly Pick<Target, "kind" | "id">[]): BatchCommand[] =>
  targets.map(({ kind, id }) => ({ command: kind === "object" ? "object.delete" : "part.delete", args: { id } }));

export const duplicateCommands = (targets: readonly Pick<Target, "kind" | "id">[]): BatchCommand[] =>
  targets.map(({ kind, id }) => ({ command: kind === "object" ? "object.duplicate" : "part.duplicate", args: { id } }));
