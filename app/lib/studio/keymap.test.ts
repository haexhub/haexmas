import { describe, expect, it } from "vitest";
import { isTypingTarget, keyAction } from "./keymap";

const ctx = { typing: false, hasSelection: true };

describe("keyAction", () => {
  it("maps the editing keys to actions", () => {
    expect(keyAction({ key: "z", ctrlKey: true }, ctx)).toEqual({ type: "undo" });
    expect(keyAction({ key: "Z", ctrlKey: true, shiftKey: true }, ctx)).toEqual({ type: "redo" });
    expect(keyAction({ key: "y", metaKey: true }, ctx)).toEqual({ type: "redo" });
    expect(keyAction({ key: "d", ctrlKey: true }, ctx)).toEqual({ type: "duplicate" });
    expect(keyAction({ key: "Delete" }, ctx)).toEqual({ type: "delete" });
    expect(keyAction({ key: "Escape" }, ctx)).toEqual({ type: "escape" });
    expect(keyAction({ key: "v" }, ctx)).toEqual({ type: "tool", tool: "select" });
  });

  it("groups with Ctrl+G and ungroups with Ctrl+Shift+G", () => {
    expect(keyAction({ key: "g", ctrlKey: true }, ctx)).toEqual({ type: "group" });
    expect(keyAction({ key: "G", ctrlKey: true, shiftKey: true }, ctx)).toEqual({ type: "ungroup" });
    expect(keyAction({ key: "g", ctrlKey: true }, { typing: false, hasSelection: false })).toBeNull();
  });

  it("nudges with the arrows, large with shift", () => {
    expect(keyAction({ key: "ArrowUp" }, ctx)).toEqual({ type: "nudge", dx: 0, dy: 1, large: false });
    expect(keyAction({ key: "ArrowLeft", shiftKey: true }, ctx)).toEqual({ type: "nudge", dx: -1, dy: 0, large: true });
  });

  it("leaves keys alone that need a selection when there is none", () => {
    const none = { typing: false, hasSelection: false };
    expect(keyAction({ key: "Delete" }, none)).toBeNull();
    expect(keyAction({ key: "ArrowUp" }, none)).toBeNull();
    expect(keyAction({ key: "z", ctrlKey: true }, none)).toEqual({ type: "undo" });
  });

  it("does nothing while the user types in a field", () => {
    expect(keyAction({ key: "Delete" }, { typing: true, hasSelection: true })).toBeNull();
    expect(keyAction({ key: "z", ctrlKey: true }, { typing: true, hasSelection: true })).toBeNull();
  });

  it("knows form fields", () => {
    expect(isTypingTarget({ tagName: "INPUT" } as unknown as EventTarget)).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: false } as unknown as EventTarget)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
