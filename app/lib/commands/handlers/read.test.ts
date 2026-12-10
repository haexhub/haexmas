import { describe, expect, it } from "vitest";
import { agent, runCommands } from "~~/tests/helpers/batch";
import { failure } from "~~/tests/helpers/failure";
import { catalogItem, layer, object, part, project } from "~~/tests/helpers/builders";
import type { ProjectView } from "~/lib/document/projectView";
import { emptyDoc, type Doc } from "~/lib/document/types";

const doc = (): Doc => {
  const d = emptyDoc();
  d.projects.p1 = project({ boundsW: 600, boundsH: 400 });
  d.projects.p2 = project({ id: "p2", name: "Anderes" });
  d.layers.l1 = layer({ id: "l1", position: 0, thickness: 4 });
  d.layers.l2 = layer({ id: "l2", position: 1, thickness: 3, gap: 2 });
  d.catalogItems.i1 = catalogItem();
  d.parts.a = part({ id: "a", layerId: "l1", name: "Haus", x: 100, y: 20 });
  d.parts.b = part({ id: "b", layerId: "l2", name: "Tanne", locked: true, catalogRevision: 0, objectId: "o1", depthOffset: 1 });
  d.parts.c = part({ id: "c", layerId: "l2", name: "Fremd", projectId: "p2" });
  d.objects.o1 = object({ id: "o1", name: "Gruppe" });
  d.templateInstances.t1 = { id: "t1", projectId: "p1", templateId: "schwibbogen", params: { width: 600 } };
  d.parts.a.templateInstanceId = "t1";
  d.parts.a.templateRole = "bogenlage:1";
  return d;
};

const read = (args: Record<string, unknown>, d = doc(), actor?: typeof agent) =>
  runCommands([{ command: "project.read", args: { project: "p1", ...args } }], d, actor).results[0]!.data as ProjectView;

describe("project.read overview", () => {
  it("names the project, layers with depth, total depth, instances, objects and parts", () => {
    const view = read({});
    expect(view.project).toMatchObject({ id: "p1", bounds: { width: 600, height: 400 }, minWeb: 1.5 });
    expect(view.layers).toEqual([
      { id: "l1", name: "Hinten", position: 0, thickness: 4, gap: 0, visible: true, depth: { start: 0, end: 4 }, parts: 1 },
      expect.objectContaining({ id: "l2", depth: { start: 6, end: 9 }, parts: 1 }),
    ]);
    expect(view.totalDepth).toBeCloseTo(10, 6);
    expect(view.templateInstances).toEqual([{ id: "t1", template: "schwibbogen", params: { width: 600 }, parts: 1 }]);
    expect(view.objects).toEqual([expect.objectContaining({ id: "o1", name: "Gruppe", parts: ["b"] })]);
    expect(view.parts.map((p) => p.id)).toEqual(["a", "b"]);
  });

  it("tells locked, catalog newer, size, placement and the link to the template", () => {
    const [a, b] = read({}).parts;
    expect(a).toMatchObject({ name: "Haus", locked: false, katalogNeuer: false, size: { width: 10, height: 10 }, template: { instance: "t1", role: "bogenlage:1" } });
    expect(a).not.toHaveProperty("catalogDeleted");
    expect(a!.placement).toMatchObject({ x: 100, y: 20, rotation: 0, scaleX: 1, depthOffset: 0 });
    expect(a!.depth).toEqual({ back: 0, front: 4 });
    expect(b).toMatchObject({ locked: true, katalogNeuer: true });
    expect(b).not.toHaveProperty("template");
    expect(b!.material).toMatchObject({ name: "Birke", thickness: 4 });
    expect(b!.color).toMatchObject({ name: "Natur", value: "#d9b27c" });
  });

  it("has no contour points anywhere", () => {
    expect(JSON.stringify(read({}))).not.toContain("points");
  });

  it("leaves out parts of other projects and refuses an unknown project", () => {
    expect(read({}).parts.map((p) => p.id)).not.toContain("c");
    expect(failure(() => runCommands([{ command: "project.read", args: { project: "nope" } }], doc())).code).toBe("not_found");
  });

  it("is a read command: no change, open to agents", () => {
    const out = runCommands([{ command: "project.read", args: { project: "p1" } }], doc(), agent);
    expect(out.patches).toEqual([]);
  });
});

describe("project.read full", () => {
  it("adds the contours of every part", () => {
    const view = read({ depth: "full" });
    expect(view.parts.every((p) => p.contour?.rings.length === 1)).toBe(true);
  });

  it("limits to the ids named, an object bringing its parts", () => {
    expect(read({ depth: "full", ids: ["a"] }).parts.map((p) => p.id)).toEqual(["a"]);
    const byObject = read({ depth: "full", ids: ["o1"] });
    expect(byObject.parts.map((p) => p.id)).toEqual(["b"]);
    expect(byObject.objects.map((o) => o.id)).toEqual(["o1"]);
  });

  it("names the id it does not know", () => {
    const error = failure(() => runCommands([{ command: "project.read", args: { project: "p1", depth: "full", ids: ["a", "c"] } }], doc()));
    expect(error.path).toBe("commands[0].args.ids[1]");
  });

  it("rejects a depth that does not exist and names the valid ones", () => {
    expect(failure(() => runCommands([{ command: "project.read", args: { project: "p1", depth: "deep" } }], doc())).validValues).toEqual(["overview", "full"]);
  });
});

describe("project.read at size (SC-009)", () => {
  const big = (): Doc => {
    const d = doc();
    const uuid = (n: number) => `${String(n).padStart(8, "0")}-1111-4222-8333-444444444444`;
    for (let i = 0; i < 200; i++) {
      d.parts[`x${i}`] = part({ id: uuid(i), name: `Teil ${i}`, layerId: i % 2 ? "l1" : "l2", x: i, catalogItemId: uuid(1000 + i), variantId: uuid(2000 + i) });
    }
    return d;
  };

  it("answers for 200 parts in well under two seconds, as the first page when they do not fit into one answer", () => {
    const d = big();
    const start = performance.now();
    const view = read({}, d);
    expect(performance.now() - start).toBeLessThan(2000);
    expect(view.totalParts).toBe(202);
    expect(new TextEncoder().encode(JSON.stringify(view)).length).toBeLessThan(64 * 1024);
    // Either everything fits, or the page says where the next one starts.
    expect(view.nextOffset).toBe(view.parts.length === 202 ? undefined : view.parts.length);
  });

  it("pages through the parts so that every page fits into one tool answer, and misses none", () => {
    const d = big();
    const seen: string[] = [];
    let offset = 0;
    for (let guard = 0; guard < 10; guard++) {
      const view = read({ limit: 100, offset }, d);
      expect(JSON.stringify(view).length).toBeLessThan(64 * 1024);
      seen.push(...view.parts.map((p) => p.id));
      if (view.nextOffset === undefined) break;
      offset = view.nextOffset;
    }
    expect(seen).toHaveLength(202);
    expect(new Set(seen).size).toBe(202);
  });

  it("refuses a limit below 1 and a negative offset", () => {
    expect(failure(() => runCommands([{ command: "project.read", args: { project: "p1", limit: 0 } }], doc())).path).toBe("commands[0].args.limit");
    expect(failure(() => runCommands([{ command: "project.read", args: { project: "p1", offset: -1 } }], doc())).path).toBe("commands[0].args.offset");
  });
});

describe("commands.describe", () => {
  const describe_ = (args: Record<string, unknown> = {}) =>
    runCommands([{ command: "commands.describe", args }], doc(), agent).results[0]!.data as {
      commands: { name: string; effect: string; actors: string; input: { type: string } }[];
      templates: { id: string; parameters: { name: string }[] }[];
      placement: { properties: Record<string, unknown> };
      limits: { maxCommandsPerCall: number; maxAnswerBytes: number };
    };

  it("lists all commands with effect and input schema, but not the ones reserved for the user", () => {
    const { commands } = describe_();
    const names = commands.map((c) => c.name);
    expect(names).toContain("part.place");
    expect(names).toContain("template.set_params");
    expect(names).toContain("project.read");
    expect(names).not.toContain("part.lock");
    expect(commands.find((c) => c.name === "template.remove")!.effect).toBe("destructive");
    expect(commands.every((c) => c.input.type === "object")).toBe(true);
    expect(names).toEqual([...names].sort());
  });

  it("limits to names and names the valid ones for an unknown command", () => {
    expect(describe_({ names: ["part.place"] }).commands.map((c) => c.name)).toEqual(["part.place"]);
    const error = failure(() => runCommands([{ command: "commands.describe", args: { names: ["part.zauber"] } }], doc()));
    expect(error.path).toBe("commands[0].args.names[0]");
    expect(error.validValues).toContain("part.place");
  });

  it("carries templates, placement forms and limits", () => {
    const result = describe_();
    expect(result.templates.find((t) => t.id === "schwibbogen")!.parameters.map((p) => p.name)).toEqual(["width", "height", "shape", "band"]);
    expect(Object.keys(result.placement.properties)).toEqual(expect.arrayContaining(["x", "relativeTo", "bounds", "template", "anchor", "baseline"]));
    expect(result.limits).toEqual({ maxCommandsPerCall: 200, maxAnswerBytes: 65536 });
  });
});
