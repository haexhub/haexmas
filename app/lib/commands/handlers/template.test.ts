import { describe, expect, it } from "vitest";
import { agent, runCommands } from "~~/tests/helpers/batch";
import { failure } from "~~/tests/helpers/failure";
import { color, layer, material, project } from "~~/tests/helpers/builders";
import { contourBounds } from "~/lib/geometry/contour";
import { emptyDoc, type Doc } from "~/lib/document/types";

/** A project with three layers and one material; ids of the instance and its parts are id1 ... id4. */
const doc = (over: (d: Doc) => void = () => undefined): Doc => {
  const d = emptyDoc();
  d.colors.c1 = color();
  d.materials["default-material-sperrholz"] = material({ id: "default-material-sperrholz" });
  d.projects.p1 = project();
  d.layers.l1 = layer({ id: "l1", position: 0 });
  d.layers.l2 = layer({ id: "l2", position: 1 });
  d.layers.l3 = layer({ id: "l3", position: 2 });
  over(d);
  return d;
};

const instantiate = (args: Record<string, unknown> = {}, d = doc()) =>
  runCommands([{ command: "template.instantiate", args: { project: "p1", template: "schwibbogen", ...args } }], d);

const items = (d: Doc) => Object.values(d.catalogItems);
const archParts = (d: Doc) => Object.values(d.parts).sort((a, b) => (a.templateRole! < b.templateRole! ? -1 : 1));
/** The part of role `bogenlage:N`; its id depends on the order the template made its rows in. */
const lagen = (d: Doc, n: number) => Object.values(d.parts).find((p) => p.origin.template?.role === `bogenlage:${n}`)!;
const frozen = (d: Doc): Doc => structuredClone(d);

describe("template.list", () => {
  it("describes every template with name, type, range and default of its parameters", () => {
    const out = runCommands([{ command: "template.list" }], doc());
    const templates = (out.results[0]!.data as { templates: { id: string; parameters: { name: string; default: unknown }[] }[] }).templates;
    const arch = templates.find((t) => t.id === "schwibbogen")!;
    expect(arch.parameters.map((p) => p.name)).toEqual(["width", "height", "shape", "band"]);
    expect(arch.parameters.find((p) => p.name === "shape")).toMatchObject({ type: "string", enum: ["ellipse", "parabola"], default: "ellipse" });
    expect(arch.parameters.find((p) => p.name === "width")).toMatchObject({ type: "number", min: 100, max: 2000, default: 600 });
  });

  it("is a read command, open to agents", () => {
    expect(() => runCommands([{ command: "template.list" }], doc(), agent)).not.toThrow();
  });
});

describe("template.instantiate", () => {
  it("makes one part per layer, each with its own catalog part of origin template", () => {
    const out = instantiate();
    expect(out.doc.templateInstances.id1).toMatchObject({ projectId: "p1", templateId: "schwibbogen", params: { width: 600, height: 400, shape: "ellipse", band: 40 } });
    expect(archParts(out.doc).map((p) => [p.templateRole, p.layerId, p.templateInstanceId])).toEqual([
      ["bogenlage:1", "l1", "id1"],
      ["bogenlage:2", "l2", "id1"],
      ["bogenlage:3", "l3", "id1"],
    ]);
    expect(items(out.doc)).toHaveLength(3);
    expect(items(out.doc).map((i) => i.templateKey).sort()).toEqual(["id1:bogenlage:1", "id1:bogenlage:2", "id1:bogenlage:3"]);
    expect(items(out.doc).every((i) => i.originKind === "template" && i.revision === 1)).toBe(true);
    const part = archParts(out.doc)[0]!;
    expect(part).toMatchObject({ x: 300, y: 0, origin: { kind: "template", template: { instanceId: "id1", role: "bogenlage:1" } } });
    expect(contourBounds(part.fassung.contour)!.width).toBeCloseTo(600, 3);
  });

  it("uses only the layers named, in order, with chosen parameters", () => {
    const out = instantiate({ layers: ["l3", "l1"], params: { width: 800, shape: "parabola" } });
    expect(archParts(out.doc).map((p) => p.layerId)).toEqual(["l3", "l1"]);
    expect(out.doc.templateInstances.id1!.params).toMatchObject({ width: 800, height: 400, shape: "parabola" });
  });

  it("suggests the build space only when the project has none", () => {
    expect(instantiate().doc.projects.p1).toMatchObject({ boundsW: 600, boundsH: 400 });
    const own = instantiate({}, doc((d) => (d.projects.p1 = project({ boundsW: 1000, boundsH: 700 }))));
    expect(own.doc.projects.p1).toMatchObject({ boundsW: 1000, boundsH: 700 });
  });

  it("names the parameter and the valid values for wrong input", () => {
    const shape = failure(() => instantiate({ params: { shape: "dreieck" } }));
    expect(shape.path).toBe("commands[0].args.params.shape");
    expect(shape.validValues).toEqual(["ellipse", "parabola"]);
    expect(failure(() => instantiate({ params: { width: 5 } })).validValues).toEqual([100, 2000]);
    expect(failure(() => instantiate({ template: "stern" })).validValues).toContain("schwibbogen");
  });

  it("refuses a project without layers, a foreign layer, a repeated layer and a missing material", () => {
    expect(failure(() => instantiate({}, doc((d) => (d.layers = {})))).path).toBe("commands[0].args.layers");
    expect(failure(() => instantiate({ layers: ["nope"] })).code).toBe("not_found");
    expect(failure(() => instantiate({ layers: ["l1", "l1"] })).path).toBe("commands[0].args.layers");
    expect(failure(() => instantiate({}, doc((d) => (d.materials = {})))).path).toBe("commands[0].args.material");
  });

  it("writes nothing when it fails", () => {
    const before = doc();
    expect(() => instantiate({ params: { band: 1 } }, before)).toThrow();
    expect(before.templateInstances).toEqual({});
  });
});

describe("template.set_params", () => {
  const setup = () => frozen(instantiate().doc);
  const set = (params: Record<string, unknown>, d: Doc) =>
    runCommands([{ command: "template.set_params", args: { instance: "id1", params } }], d, undefined, false, 100);

  it("updates the same catalog parts, raises their revision and lets linked parts follow", () => {
    const out = set({ width: 800 }, setup());
    expect(items(out.doc)).toHaveLength(3);
    expect(items(out.doc).map((i) => i.id).sort()).toEqual(items(setup()).map((i) => i.id).sort());
    expect(items(out.doc).every((i) => i.revision === 2 && i.width === 800)).toBe(true);
    for (const part of archParts(out.doc)) {
      expect(part.catalogRevision).toBe(2);
      expect(part.x).toBe(400);
      expect(contourBounds(part.fassung.contour)!.width).toBeCloseTo(800, 3);
    }
    expect(out.doc.templateInstances.id1!.params).toMatchObject({ width: 800, height: 400 });
  });

  it("keeps the revision when the contour does not change", () => {
    const out = set({ width: 600 }, setup());
    expect(items(out.doc).every((i) => i.revision === 1)).toBe(true);
  });

  it("does not move detached parts, which keep their shape", () => {
    const start = setup();
    const third = lagen(start, 3).id;
    const detached = frozen(runCommands([{ command: "template.detach", args: { parts: [third] } }], start, undefined, false, 100).doc);
    const out = set({ height: 300 }, detached);
    expect(out.doc.parts[third]).toEqual(detached.parts[third]);
    expect(lagen(out.doc, 2).catalogRevision).toBe(2);
    expect(out.results[0]!.summary).toContain("1 detached");
  });

  it("ten parameter changes leave the number of catalog parts the same (SC-022)", () => {
    let d = setup();
    const before = items(d).length;
    for (let i = 1; i <= 10; i++) {
      d = runCommands([{ command: "template.set_params", args: { instance: "id1", params: { width: 600 + i * 10, shape: i % 2 ? "parabola" : "ellipse" } } }], d, undefined, false, 100 * i).doc;
    }
    expect(items(d)).toHaveLength(before);
    expect(Object.keys(d.catalogVariants)).toHaveLength(3);
    expect(items(d).every((i) => i.revision === 11)).toBe(true);
  });

  it("checks the merged parameters and names the culprit", () => {
    const bad = failure(() => set({ band: 400 }, setup()));
    expect(bad.path).toBe("commands[0].args.params.band");
    expect(failure(() => set({}, setup())).code).toBe("invalid_input");
    expect(failure(() => runCommands([{ command: "template.set_params", args: { instance: "nope", params: { width: 700 } } }], setup())).code).toBe("not_found");
  });

  it("is refused for a locked part when an agent runs it", () => {
    const d = setup();
    lagen(d, 2).locked = true;
    expect(failure(() => runCommands([{ command: "template.set_params", args: { instance: "id1", params: { width: 900 } } }], d, agent)).code).toBe("locked");
  });
});

describe("template.detach and template.remove", () => {
  const setup = () => frozen(instantiate().doc);

  it("detaches the parts of an instance and removes the instance", () => {
    const out = runCommands([{ command: "template.detach", args: { instance: "id1" } }], setup());
    expect(out.doc.templateInstances).toEqual({});
    expect(Object.values(out.doc.parts).every((p) => p.templateInstanceId === null && p.templateRole === null)).toBe(true);
    expect(items(out.doc)).toHaveLength(3);
  });

  it("needs exactly one of instance and parts, and parts that are linked", () => {
    expect(failure(() => runCommands([{ command: "template.detach", args: {} }], setup())).code).toBe("invalid_input");
    const start = setup();
    const second = lagen(start, 2).id;
    expect(failure(() => runCommands([{ command: "template.detach", args: { instance: "id1", parts: [second] } }], start)).code).toBe("invalid_input");
    const once = frozen(runCommands([{ command: "template.detach", args: { parts: [second] } }], start).doc);
    expect(failure(() => runCommands([{ command: "template.detach", args: { parts: [second] } }], once)).path).toBe("commands[0].args.parts[0]");
  });

  it("template.remove deletes the parts and keeps the catalog parts (FR-027)", () => {
    const out = runCommands([{ command: "template.remove", args: { instance: "id1" } }], setup(), undefined, true);
    expect(out.doc.templateInstances).toEqual({});
    expect(out.doc.parts).toEqual({});
    expect(items(out.doc)).toHaveLength(3);
  });

  it("template.remove with detachParts keeps the parts", () => {
    const out = runCommands([{ command: "template.remove", args: { instance: "id1", detachParts: true } }], setup(), undefined, true);
    expect(Object.keys(out.doc.parts)).toHaveLength(3);
    expect(Object.values(out.doc.parts).every((p) => p.templateInstanceId === null)).toBe(true);
  });

  it("template.remove is destructive: an agent needs delete_items", () => {
    expect(failure(() => runCommands([{ command: "template.remove", args: { instance: "id1" } }], setup(), agent)).code).toBe("needs_destructive");
  });

  it("part.update on a linked part detaches it, so later parameter changes skip it", () => {
    const start = setup();
    const second = lagen(start, 2).id;
    const moved = frozen(runCommands([{ command: "part.update", args: { id: second, place: { x: 10, y: 10 } } }], start, undefined, false, 100).doc);
    expect(moved.parts[second]!.templateInstanceId).toBeNull();
    const out = runCommands([{ command: "template.set_params", args: { instance: "id1", params: { width: 900 } } }], moved, undefined, false, 200);
    expect(out.doc.parts[second]!.x).toBe(10);
  });
});

describe("place with a template anchor", () => {
  const withInstance = () => frozen(instantiate().doc);
  const placeAt = (spec: Record<string, unknown>) => {
    const d = withInstance();
    d.catalogItems.i9 = { ...Object.values(d.catalogItems)[0]!, id: "i9", templateKey: null, originKind: "hand" };
    d.catalogVariants.v9 = { ...Object.values(d.catalogVariants)[0]!, id: "v9", itemId: "i9" };
    return runCommands([{ command: "part.place", args: { project: "p1", item: "i9", layer: "l1", place: { template: "id1", ...spec } } }], d, undefined, false, 100);
  };

  it("puts the foot on the anchor, at the baseline height when given", () => {
    expect(placeAt({ anchor: "arch-center" }).doc.parts.id101).toMatchObject({ x: 300, y: 0 });
    expect(placeAt({ anchor: "arch-left", baseline: 40 }).doc.parts.id101).toMatchObject({ x: 20, y: 40 });
  });

  it("names the anchors when the anchor is missing or unknown, and the instance when it is not found", () => {
    expect(failure(() => placeAt({})).validValues).toContain("arch-center");
    expect(failure(() => placeAt({ anchor: "mitte" })).path).toBe("commands[0].args.place.anchor");
    expect(failure(() => placeAt({ anchor: "arch-center", template: "nope" })).code).toBe("not_found");
  });
});
