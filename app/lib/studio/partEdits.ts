import type { BatchCommand } from "~/lib/commands/applyBatch";
import { moveBy, round2, type Resolved } from "./transform";

/** The commands behind the editor's mouse and key actions. Each action is one batch, so it is one step in the history (FR-053). */

export const moveCommands = (moves: readonly { id: string; x: number; y: number }[]): BatchCommand[] =>
  moves.map(({ id, x, y }) => ({ command: "part.update", args: { id, place: { x: round2(x), y: round2(y) } } }));

/** Moves parts by an offset, as the arrow keys and a drag do. */
export const nudgeCommands = (parts: readonly { id: string; x: number; y: number }[], dx: number, dy: number): BatchCommand[] =>
  moveCommands(parts.map((p) => ({ id: p.id, ...moveBy(p, dx, dy) })));

export const resizeCommand = (id: string, r: Pick<Resolved, "x" | "y" | "width" | "height">): BatchCommand => ({
  command: "part.update",
  args: { id, place: { x: r.x, y: r.y }, size: { width: r.width, height: r.height } },
});

export const rotateCommand = (id: string, rotation: number): BatchCommand => ({ command: "part.update", args: { id, rotation } });

export const deleteCommands = (ids: readonly string[]): BatchCommand[] => ids.map((id) => ({ command: "part.delete", args: { id } }));

export const duplicateCommands = (ids: readonly string[]): BatchCommand[] => ids.map((id) => ({ command: "part.duplicate", args: { id } }));
