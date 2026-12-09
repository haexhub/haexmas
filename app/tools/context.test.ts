import { describe, expect, it } from "vitest";
import { CommandError, invalid } from "~/lib/commands/errors";
import { defineTool, encodeAnswer, MAX_ANSWER_BYTES } from "./context";
import { registerTools } from "./index";

const signal = new AbortController().signal;

describe("defineTool", () => {
  it("answers ok: true with the fields of the tool", async () => {
    const tool = defineTool(async () => ({ projects: [] }));
    expect(JSON.parse(await tool({}, { signal }))).toEqual({ ok: true, projects: [] });
  });

  it("turns a command error into the error form with cause and valid values", async () => {
    const tool = defineTool(async () => {
      throw invalid("depth must be overview or full", "depth", ["overview", "full"]);
    });
    expect(JSON.parse(await tool({}, { signal }))).toEqual({
      ok: false,
      error: {
        code: "invalid_input",
        message: "depth must be overview or full",
        path: "depth",
        validValues: ["overview", "full"],
      },
    });
  });

  it("keeps the code and the batch index of other command errors", async () => {
    const tool = defineTool(async () => {
      throw new CommandError({ code: "locked", message: "part a is locked", commandIndex: 3 });
    });
    const answer = JSON.parse(await tool({}, { signal }));
    expect(answer.error).toEqual({ code: "locked", message: "part a is locked", commandIndex: 3 });
  });

  it("rethrows unexpected errors with a short text", async () => {
    const tool = defineTool(async () => {
      throw new Error("x".repeat(1000));
    });
    await expect(tool({}, { signal })).rejects.toThrow(/^x{300}$/);
  });
});

describe("encodeAnswer", () => {
  it("replaces an answer over 64 KiB with the too_large error", () => {
    const answer = JSON.parse(encodeAnswer({ ok: true, svg: "a".repeat(MAX_ANSWER_BYTES) }));
    expect(answer.ok).toBe(false);
    expect(answer.error.code).toBe("too_large");
    expect(answer.error.message).toContain("limit");
  });

  it("counts bytes, not characters", () => {
    const answer = JSON.parse(encodeAnswer({ ok: true, text: "ä".repeat(MAX_ANSWER_BYTES / 2 - 10) }));
    expect(answer.error.code).toBe("too_large");
  });
});

describe("registerTools", () => {
  it("registers each handler by name and removes them all again", () => {
    const registered: string[] = [];
    const removed: string[] = [];
    const remove = registerTools(
      {
        register(name) {
          registered.push(name);
          return () => removed.push(name);
        },
      },
      { a: async () => "", b: async () => "" },
    );
    expect(registered).toEqual(["a", "b"]);
    remove();
    expect(removed).toEqual(["a", "b"]);
  });
});
