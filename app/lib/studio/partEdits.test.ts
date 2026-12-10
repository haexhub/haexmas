import { describe, expect, it } from "vitest";
import { deleteCommands, duplicateCommands, moveCommands, nudgeCommands, resizeCommand, rotateCommand } from "./partEdits";

describe("part edits", () => {
  it("moves with 0.01 mm resolution", () => {
    expect(moveCommands([{ id: "a", x: 1.004, y: 2 }])).toEqual([{ command: "part.update", args: { id: "a", place: { x: 1, y: 2 } } }]);
  });
  it("nudges every part by the same offset in one batch", () => {
    const batch = nudgeCommands([{ id: "a", x: 0, y: 0 }, { id: "b", x: 10, y: 10 }], 0.5, -0.5);
    expect(batch.map((c) => c.args)).toEqual([
      { id: "a", place: { x: 0.5, y: -0.5 } },
      { id: "b", place: { x: 10.5, y: 9.5 } },
    ]);
  });
  it("resizes with position and size in one command", () => {
    expect(resizeCommand("a", { x: 1, y: 2, width: 30, height: 20 }).args).toEqual({ id: "a", place: { x: 1, y: 2 }, size: { width: 30, height: 20 } });
  });
  it("rotates, deletes and duplicates", () => {
    expect(rotateCommand("a", 15).args).toEqual({ id: "a", rotation: 15 });
    expect(deleteCommands(["a", "b"])).toHaveLength(2);
    expect(duplicateCommands(["a"])[0]).toEqual({ command: "part.duplicate", args: { id: "a" } });
  });
});
