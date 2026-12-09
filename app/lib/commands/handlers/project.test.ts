import { describe, expect, it } from "vitest";
import { layer, part, project } from "~~/tests/helpers/builders";
import { agent, runCommands, user } from "~~/tests/helpers/batch";
import { emptyDoc } from "~/lib/document/types";
import { CommandError } from "../errors";

const create = (args: Record<string, unknown>) => runCommands([{ command: "project.create", args }]);

const failure = (fn: () => unknown): CommandError => {
  try {
    fn();
  } catch (error) {
    if (error instanceof CommandError) return error;
    throw error;
  }
  throw new Error("expected a CommandError");
};

describe("project.create", () => {
  it("creates a project with the default settings", () => {
    const out = create({ name: "Schwibbogen" });
    expect(out.results[0]!.ids).toEqual(["id1"]);
    expect(out.doc.projects.id1).toEqual({
      id: "id1",
      name: "Schwibbogen",
      boundsW: null,
      boundsH: null,
      minWeb: 1.5,
      stepSmall: 0.5,
      stepLarge: 5,
      grid: 5,
    });
  });

  it("takes the build space when given", () => {
    const out = create({ name: "A", bounds: { width: 600, height: 400 } });
    expect(out.doc.projects.id1).toMatchObject({ boundsW: 600, boundsH: 400 });
  });

  it("rejects an empty name and a build space of zero", () => {
    expect(failure(() => create({ name: "   " })).path).toBe("commands[0].args.name");
    const error = failure(() => create({ name: "A", bounds: { width: 0, height: 400 } }));
    expect(error.code).toBe("invalid_input");
    expect(error.path).toBe("commands[0].args.bounds.width");
  });
});

describe("project.open", () => {
  it("reports the loaded project and its counts without changing anything", () => {
    const doc = emptyDoc();
    doc.projects.p1 = project();
    doc.layers.l1 = layer();
    doc.parts.a = part();
    const out = runCommands([{ command: "project.open", args: { project: "p1" } }], doc);
    expect(out.patches).toEqual([]);
    expect(out.results[0]!.data).toEqual({ id: "p1", name: "Entwurf", layers: 1, parts: 1 });
  });

  it("says not_found for a project that is not loaded", () => {
    const error = failure(() => runCommands([{ command: "project.open", args: { project: "x" } }]));
    expect(error.code).toBe("not_found");
    expect(error.message).toContain("list_projects");
  });
});

describe("project.rename, set_bounds and set_settings", () => {
  const doc = () => {
    const d = emptyDoc();
    d.projects.p1 = project();
    return d;
  };

  it("rename trims and rejects empty names", () => {
    expect(runCommands([{ command: "project.rename", args: { project: "p1", name: " Neu " } }], doc()).doc.projects.p1!.name).toBe("Neu");
    expect(failure(() => runCommands([{ command: "project.rename", args: { project: "p1", name: "" } }], doc())).code).toBe("invalid_input");
  });

  it("set_bounds needs positive sizes", () => {
    const ok = runCommands([{ command: "project.set_bounds", args: { project: "p1", width: 300, height: 200 } }], doc());
    expect(ok.doc.projects.p1).toMatchObject({ boundsW: 300, boundsH: 200 });
    expect(failure(() => runCommands([{ command: "project.set_bounds", args: { project: "p1", width: 300, height: -1 } }], doc())).path).toBe(
      "commands[0].args.height",
    );
  });

  it("set_settings changes only the given fields", () => {
    const out = runCommands([{ command: "project.set_settings", args: { project: "p1", minWeb: 2, grid: 10 } }], doc());
    expect(out.doc.projects.p1).toMatchObject({ minWeb: 2, grid: 10, stepSmall: 0.5, stepLarge: 5 });
  });

  it("set_settings refuses an empty change and non-positive values", () => {
    expect(failure(() => runCommands([{ command: "project.set_settings", args: { project: "p1" } }], doc())).code).toBe("invalid_input");
    expect(failure(() => runCommands([{ command: "project.set_settings", args: { project: "p1", minWeb: 0 } }], doc())).path).toBe(
      "commands[0].args.minWeb",
    );
  });

  it("a command on an unknown project fails with not_found", () => {
    expect(failure(() => runCommands([{ command: "project.rename", args: { project: "x", name: "A" } }])).code).toBe("not_found");
  });
});

describe("project.delete", () => {
  const doc = () => {
    const d = emptyDoc();
    d.projects.p1 = project();
    d.projects.p2 = project({ id: "p2" });
    d.layers.l1 = layer();
    d.layers.l2 = layer({ id: "l2", projectId: "p2" });
    d.parts.a = part();
    d.parts.b = part({ id: "b", projectId: "p2", layerId: "l2" });
    return d;
  };

  it("removes the project with its layers and parts and leaves the others alone", () => {
    const out = runCommands([{ command: "project.delete", args: { project: "p1" } }], doc(), user, true);
    expect(Object.keys(out.doc.projects)).toEqual(["p2"]);
    expect(Object.keys(out.doc.layers)).toEqual(["l2"]);
    expect(Object.keys(out.doc.parts)).toEqual(["b"]);
    expect(out.results[0]!.summary).toContain("history is gone");
  });

  it("is refused for an agent unless the destructive tool runs it", () => {
    const error = failure(() => runCommands([{ command: "project.delete", args: { project: "p1" } }], doc(), agent));
    expect(error.code).toBe("needs_destructive");
  });
});
