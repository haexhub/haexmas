import { describe, expect, it } from "vitest";
import { allCommands } from "~/lib/commands/handlers";
import { TOOL_DEFINITIONS } from "~/tools/definitions";

describe("descriptions in both languages (SC-016)", () => {
  it("gives every command a German and an English description", () => {
    const bad = allCommands.filter((c) => !c.description.de.trim() || !c.description.en.trim()).map((c) => c.name);
    expect(bad).toEqual([]);
  });

  it("gives every tool a German and an English title and example sentences", () => {
    const bad = TOOL_DEFINITIONS.filter((t) => !t.title.de.trim() || !t.title.en.trim() || t.examples.de.length === 0 || t.examples.en.length === 0).map((t) => t.name);
    expect(bad).toEqual([]);
  });

  it("writes the German and the English description differently", () => {
    const same = allCommands.filter((c) => c.description.de === c.description.en).map((c) => c.name);
    expect(same).toEqual([]);
  });
});
