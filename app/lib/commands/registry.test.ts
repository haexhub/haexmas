import { describe, expect, it } from "vitest";
import { CommandRegistry, type CommandDef } from "./registry";
import { validate } from "./schema";

const def = (name: string, over: Partial<CommandDef> = {}): CommandDef => ({
  name,
  effect: "change",
  actors: "both",
  description: { de: "Beschreibung", en: "Description" },
  input: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  run: () => ({ ids: [], summary: "" }),
  ...over,
});

describe("CommandRegistry", () => {
  it("registers and finds commands", () => {
    const registry = new CommandRegistry().register(def("part.update"));
    expect(registry.has("part.update")).toBe(true);
    expect(registry.get("part.update").effect).toBe("change");
  });

  it("refuses a name twice", () => {
    const registry = new CommandRegistry().register(def("part.update"));
    expect(() => registry.register(def("part.update"))).toThrow(/twice/);
  });

  it("refuses names that are not group.action", () => {
    for (const bad of ["update", "Part.update", "part.Update", "part.update.more", "part."]) {
      expect(() => new CommandRegistry().register(def(bad)), bad).toThrow(/group\.action/);
    }
  });

  it("requires a description in both languages (FR-003)", () => {
    expect(() => new CommandRegistry().register(def("part.update", { description: { de: "x", en: " " } }))).toThrow(/German and English/);
  });

  it("names the known commands when one is unknown", () => {
    const registry = new CommandRegistry().register(def("b.two")).register(def("a.one"));
    expect(() => registry.get("c.three")).toThrow(/Unknown command/);
    expect(() => registry.get("c.three")).toThrow(expect.objectContaining({ code: "unknown_command" }));
    try {
      registry.get("c.three");
    } catch (e) {
      expect((e as { validValues: string[] }).validValues).toEqual(["a.one", "b.two"]);
    }
  });

  it("describes commands with an input that passes its own schema check", () => {
    const registry = new CommandRegistry().register(def("a.one")).register(def("b.two"));
    const all = registry.describeAll();
    expect(all.map((c) => c.name)).toEqual(["a.one", "b.two"]);
    for (const c of all) expect(validate(c.input, { id: "x" })).toBeNull();
    expect(registry.describeAll(["b.two"])).toHaveLength(1);
  });

  it("validates arguments and reports the path below args", () => {
    const registry = new CommandRegistry().register(def("part.update"));
    expect(() => registry.validateArgs("part.update", { id: 3 })).toThrow(/string/);
    expect(() => registry.validateArgs("part.update", { id: "ok" })).not.toThrow();
  });
});
