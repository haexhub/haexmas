import { describe, expect, it } from "vitest";
import { deleteCommands, duplicateCommands, moveCommands, nudgeCommands, resizeCommand, rotateCommand, scaleObjectCommand } from "./partEdits";

describe("part edits", () => {
  it("moves with 0.01 mm resolution", () => {
    expect(moveCommands([{ kind: "part", id: "a", x: 1.004, y: 2 }])).toEqual([{ command: "part.update", args: { id: "a", place: { x: 1, y: 2 } } }]);
  });
  it("nudges every part by the same offset in one batch", () => {
    const batch = nudgeCommands([{ kind: "part", id: "a", x: 0, y: 0 }, { kind: "part", id: "b", x: 10, y: 10 }], 0.5, -0.5);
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
    expect(deleteCommands([{ kind: "part", id: "a" }, { kind: "part", id: "b" }])).toHaveLength(2);
    expect(duplicateCommands([{ kind: "part", id: "a" }])[0]).toEqual({ command: "part.duplicate", args: { id: "a" } });
  });

  it("sends objects to the object commands", () => {
    expect(moveCommands([{ kind: "object", id: "o", x: 5, y: 6 }])[0]).toEqual({ command: "object.update", args: { id: "o", place: { x: 5, y: 6 } } });
    expect(deleteCommands([{ kind: "object", id: "o" }])[0]!.command).toBe("object.delete");
    expect(duplicateCommands([{ kind: "object", id: "o" }])[0]!.command).toBe("object.duplicate");
    expect(rotateCommand("o", 30, "object").command).toBe("object.update");
    expect(scaleObjectCommand("o", { x: 1, y: 2, scaleX: 1.5 }).args).toEqual({ id: "o", scale: 1.5, place: { x: 1, y: 2 } });
  });
});
