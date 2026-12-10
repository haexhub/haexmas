import { describe, expect, it } from "vitest";
import { jumpBatches, jumpTo } from "./jump";

const log = [
  { seq: 1, undone: false },
  { seq: 2, undone: false },
  { seq: 3, undone: true },
  { seq: 4, undone: true },
];

describe("jumpTo", () => {
  it("undoes what came after an applied step", () => {
    expect(jumpTo(log, 1)).toEqual({ action: "undo", steps: 1 });
  });
  it("redoes up to an undone step", () => {
    expect(jumpTo(log, 4)).toEqual({ action: "redo", steps: 2 });
    expect(jumpTo(log, 3)).toEqual({ action: "redo", steps: 1 });
  });
  it("does nothing for the current step or an unknown one", () => {
    expect(jumpTo(log, 2)).toBeNull();
    expect(jumpTo(log, 99)).toBeNull();
  });
});

describe("jumpBatches", () => {
  it("splits long jumps into batches of at most 20 steps", () => {
    expect(jumpBatches({ action: "undo", steps: 45 }).map((b) => b.args.steps)).toEqual([20, 20, 5]);
    expect(jumpBatches({ action: "redo", steps: 2 })).toEqual([{ command: "history.redo", args: { steps: 2 } }]);
  });
});
