import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { allCommands } from "./handlers";
import { UI_ACTIONS, USER_ONLY_COMMANDS } from "./uiActions";

const root = resolve(__dirname, "../../..");
const covered = new Set(UI_ACTIONS.map((a) => a.command));

/**
 * Commands an agent can run that the interface cannot yet, each with the task that closes the gap (SC-003).
 * The test fails when a command is both here and covered, so the list can only shrink.
 */
const OPEN_GAPS: Record<string, string> = {
  "material.create": "T072 (MaterialManager)",
  "material.update": "T072 (MaterialManager)",
  "material.delete": "T072 (MaterialManager)",
  "color.update": "T072 (MaterialManager)",
  "color.delete": "T072 (MaterialManager)",
  "tag.rename_all": "T084",
  "project.rename": "T085",
  "project.set_bounds": "T085",
  "project.delete": "T075",
  "project.open": "T075",
  "template.instantiate": "T086",
  "template.set_params": "T086",
  "template.detach": "T086",
  "template.remove": "T086",
};

/** Not built yet: object commands arrive with T060 and T061; T062 must put their actions into `UI_ACTIONS`. */
const OBJECT_COMMANDS = ["object.group", "object.ungroup", "object.update", "catalog.create_object", "catalog.update_object"];

const names = new Set(allCommands.map((c) => c.name));

describe("interface coverage of the commands (SC-003)", () => {
  it("every action names a command that exists", () => {
    expect(UI_ACTIONS.filter((a) => !names.has(a.command)).map((a) => a.command)).toEqual([]);
  });

  it("every file an action names exists and sends its command", () => {
    const wrong = UI_ACTIONS.filter((a) => !a.files.some((f) => existsSync(resolve(root, f)) && readFileSync(resolve(root, f), "utf8").includes(a.command))).map((a) => `${a.command}: ${a.files.join(", ")}`);
    expect(wrong).toEqual([]);
  });

  it("every command that changes something is reachable from the interface, except the listed gaps", () => {
    const missing = allCommands
      .filter((c) => c.effect !== "read" && c.actors !== "user" && !covered.has(c.name) && !(c.name in OPEN_GAPS))
      .map((c) => c.name);
    expect(missing).toEqual([]);
  });

  it("a gap that is closed leaves the list of gaps", () => {
    expect(Object.keys(OPEN_GAPS).filter((name) => covered.has(name))).toEqual([]);
    expect(Object.keys(OPEN_GAPS).filter((name) => !names.has(name))).toEqual([]);
  });

  it("only the documented commands are for the user alone, and the interface has them", () => {
    expect(allCommands.filter((c) => c.actors === "user").map((c) => c.name).sort()).toEqual([...USER_ONLY_COMMANDS].sort());
    expect(USER_ONLY_COMMANDS.filter((name) => !covered.has(name))).toEqual([]);
  });

  it("object commands are a known gap until T062", () => {
    const registered = OBJECT_COMMANDS.filter((name) => names.has(name));
    // Once T060 and T061 register them, they must be covered: this fails and tells T062 what is left.
    expect(registered.filter((name) => !covered.has(name))).toEqual([]);
  });
});
