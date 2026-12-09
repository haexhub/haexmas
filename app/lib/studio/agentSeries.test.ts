import { describe, expect, it } from "vitest";
import type { Actor } from "~/lib/commands/registry";
import type { RunEvent } from "~/lib/commands/run";
import { foldRun } from "./agentSeries";

const agent = (name: string): Actor => ({ kind: "agent", name });
const user: Actor = { kind: "user", name: "" };

const event = (actor: Actor, ids: string[], opts: { seq?: number | null; scope?: string } = {}): RunEvent => ({
  input: { actor, commands: [] },
  output: {
    results: [{ command: "x", ids, summary: "" }] as RunEvent["output"]["results"],
    historySeq: opts.seq === undefined ? 1 : opts.seq,
    changed: 1,
    scope: opts.scope ?? "p1",
  },
});

describe("foldRun", () => {
  it("collects the runs of one agent into one series", () => {
    let series = foldRun(null, event(agent("Claude"), ["a", "b"]));
    series = foldRun(series, event(agent("Claude"), ["b", "c"]));
    expect(series).toMatchObject({ agent: "Claude", scope: "p1", steps: 2 });
    expect([...series!.ids].sort()).toEqual(["a", "b", "c"]);
  });

  it("ends the series when the user changes something, so undo cannot reach the user's steps", () => {
    const series = foldRun(null, event(agent("Claude"), ["a"]));
    expect(foldRun(series, event(user, ["z"]))).toBeNull();
  });

  it("starts a new series for another agent or another scope", () => {
    const first = foldRun(null, event(agent("Claude"), ["a"]));
    expect(foldRun(first, event(agent("Codex"), ["b"]))).toMatchObject({ agent: "Codex", steps: 1 });
    expect(foldRun(first, event(agent("Claude"), ["b"], { scope: "p2" }))).toMatchObject({ scope: "p2", steps: 1 });
  });

  it("ignores a run that wrote nothing", () => {
    const first = foldRun(null, event(agent("Claude"), ["a"]));
    expect(foldRun(first, event(agent("Claude"), ["a"], { seq: null }))).toBe(first);
    expect(foldRun(null, event(agent("Claude"), [], { seq: null }))).toBeNull();
  });
});
