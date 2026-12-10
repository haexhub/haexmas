/** What a key press means in the editor (FR-052). The mapping is plain data so it can be tested without a browser. */
export type KeyAction =
  | { type: "tool"; tool: "select" }
  | { type: "duplicate" }
  | { type: "copy" }
  | { type: "paste" }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "delete" }
  | { type: "nudge"; dx: number; dy: number; large: boolean }
  | { type: "escape" }
  | { type: "selectAll" }
  | { type: "group" }
  | { type: "ungroup" };

export interface KeyInput {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}

export interface KeyContext {
  /** An input, text area or the like has the focus: keys belong to it. */
  typing: boolean;
  hasSelection: boolean;
}

/** True when the key press goes to a form field and not to the editor. */
export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== "string") return false;
  return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable === true;
}

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

export function keyAction(input: KeyInput, context: KeyContext): KeyAction | null {
  if (context.typing) return null;
  const mod = Boolean(input.ctrlKey || input.metaKey);
  const key = input.key.length === 1 ? input.key.toLowerCase() : input.key;

  if (mod) {
    if (input.altKey) return null;
    if (key === "z") return input.shiftKey ? { type: "redo" } : { type: "undo" };
    if (key === "y") return { type: "redo" };
    if (key === "d") return context.hasSelection ? { type: "duplicate" } : null;
    if (key === "c") return context.hasSelection ? { type: "copy" } : null;
    if (key === "v") return { type: "paste" };
    if (key === "a") return { type: "selectAll" };
    if (key === "g") return context.hasSelection ? { type: input.shiftKey ? "ungroup" : "group" } : null;
    return null;
  }
  if (key === "v") return { type: "tool", tool: "select" };
  if (key === "Escape") return { type: "escape" };
  if (key === "Delete" || key === "Backspace") return context.hasSelection ? { type: "delete" } : null;
  const arrow = ARROWS[key];
  if (arrow) return context.hasSelection ? { type: "nudge", dx: arrow[0], dy: arrow[1], large: Boolean(input.shiftKey) } : null;
  return null;
}
