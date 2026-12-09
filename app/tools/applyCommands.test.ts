import { beforeEach, describe, expect, it } from "vitest";
import { toolFixture } from "~~/tests/helpers/toolDeps";

let t: Awaited<ReturnType<typeof toolFixture>>;
beforeEach(async () => {
  t = await toolFixture();
});

/** A project with one layer and a catalog with the default materials. */
async function seed() {
  const out = await t.apply([
    { command: "catalog.seed_defaults" },
    { command: "project.create", args: { name: "Haus", bounds: { width: 300, height: 200 } } },
    { command: "layer.create", args: { project: { ref: "#1.ids[0]" }, name: "Hinten" } },
  ]);
  expect(out.ok, JSON.stringify(out)).toBe(true);
  return { project: out.results[1].ids[0] as string, layer: out.results[2].ids[0] as string };
}

describe("apply_commands", () => {
  it("runs a batch with references between commands as one history step by the agent", async () => {
    const { project, layer } = await seed();
    const out = await t.apply(
      [
        { command: "catalog.create_part", args: { name: "Wand", shape: { kind: "rect", width: 40, height: 30 }, variant: { material: "default-material-sperrholz" } } },
        { command: "part.place", args: { project, item: { ref: "#0.ids[0]" }, layer, place: { x: 100, y: 0 } } },
      ],
      { project },
    );
    expect(out).toMatchObject({ ok: true, historySeq: 1 });
    expect(out.results.map((r: { command: string }) => r.command)).toEqual(["catalog.create_part", "part.place"]);
    const [step] = await t.history.list(project);
    expect(step).toMatchObject({ authorKind: "agent", authorName: "Claude", brief: "Test" });
    expect(Object.values(t.store.doc.parts)).toHaveLength(1);
  });

  it("changes nothing and names cause, place and valid values when a command is wrong", async () => {
    const { project, layer } = await seed();
    const before = t.store.doc;
    const out = await t.apply(
      [
        { command: "layer.create", args: { project, name: "Neu" } },
        { command: "layer.update", args: { id: layer, thickness: 0 } },
      ],
      { project },
    );
    expect(out).toMatchObject({ ok: false, error: { code: "invalid_input", path: "commands[1].args.thickness", commandIndex: 1 } });
    expect(t.store.doc).toBe(before);
    const unknown = await t.apply([{ command: "layer.zaubern" }], { project });
    expect(unknown.error.code).toBe("unknown_command");
    expect(unknown.error.validValues).toContain("layer.create");
    const shape = await t.apply([{ command: "catalog.create_part", args: { name: "X", shape: { kind: "dreieck", width: 1, height: 1 } } }]);
    expect(shape.error.validValues).toEqual(["rect", "ellipse", "polygon"]);
  });

  it("fails with locked when a batch touches a part the user locked, and changes nothing", async () => {
    const { project, layer } = await seed();
    await t.apply(
      [
        { command: "catalog.create_part", args: { name: "Wand", shape: { kind: "rect", width: 40, height: 30 }, variant: { material: "default-material-sperrholz" } } },
        { command: "part.place", args: { project, item: { ref: "#0.ids[0]" }, layer, place: { x: 100, y: 0 } } },
      ],
      { project },
    );
    const part = Object.keys(t.store.doc.parts)[0]!;
    await t.runner.run({ actor: { kind: "user", name: "" }, scope: project, commands: [{ command: "part.lock", args: { ids: [part], locked: true } }] });
    const out = await t.apply(
      [
        { command: "layer.create", args: { project, name: "Neu" } },
        { command: "part.update", args: { id: part, name: "Anders" } },
      ],
      { project },
    );
    expect(out.ok).toBe(false);
    expect(out.error.code).toBe("locked");
    expect(out.error.message).toContain(part);
    expect(Object.values(t.store.doc.layers)).toHaveLength(1);
  });

  it("refuses destructive commands and the user's lock command", async () => {
    const { project, layer } = await seed();
    expect((await t.apply([{ command: "layer.delete", args: { id: layer } }], { project })).error.code).toBe("needs_destructive");
    expect((await t.apply([{ command: "part.lock", args: { ids: ["x"], locked: true } }], { project })).error.code).toBe("unknown_command");
    expect(t.store.doc.layers[layer]).toBeDefined();
  });

  it("needs agent and brief, and at most 200 non-empty commands", async () => {
    const { project } = await seed();
    expect((await t.call("apply_commands", { brief: "b", commands: [{ command: "catalog.seed_defaults" }] })).error.path).toBe("agent");
    expect((await t.call("apply_commands", { agent: "A", brief: " ", commands: [{ command: "catalog.seed_defaults" }] })).error.path).toBe("brief");
    expect((await t.apply([], { project })).error.path).toBe("commands");
    const many = Array.from({ length: 201 }, () => ({ command: "project.rename", args: { project, name: "N" } }));
    const tooMany = await t.apply(many, { project });
    expect(tooMany.error.code).toBe("invalid_input");
    expect(tooMany.error.message).toContain("200");
    expect((await t.apply([{ args: {} }], { project })).error.path).toBe("commands[0].command");
  });

  it("runs 200 commands in one call", async () => {
    const { project } = await seed();
    const many = Array.from({ length: 200 }, (_, i) => ({ command: "project.rename", args: { project, name: `N${i}` } }));
    const out = await t.apply(many, { project });
    expect(out.ok, JSON.stringify(out).slice(0, 300)).toBe(true);
    expect(out.results).toHaveLength(200);
    expect(t.store.doc.projects[project]!.name).toBe("N199");
  });

  it("hands maxDeviation to the commands that offer it, unless they name their own", async () => {
    const out = await t.apply(
      [
        { command: "catalog.create_part", args: { name: "Kreis", svgPath: "M0 0 A 10 10 0 1 1 0 20 A 10 10 0 1 1 0 0 Z" } },
        { command: "catalog.create_part", args: { name: "Kreis2", svgPath: "M0 0 A 10 10 0 1 1 0 20 A 10 10 0 1 1 0 0 Z", maxDeviation: 0.05 } },
      ],
      { maxDeviation: 2 },
    );
    expect(out.ok, JSON.stringify(out)).toBe(true);
    const [coarse, fine] = Object.values(t.store.doc.catalogItems);
    expect(coarse!.contour!.rings[0]!.points.length).toBeLessThan(fine!.contour!.rings[0]!.points.length);
    expect((await t.apply([{ command: "catalog.seed_defaults" }], { maxDeviation: 0 })).error.path).toBe("maxDeviation");
  });

  it("names the project when none or several are open and the call names none", async () => {
    const { project } = await seed();
    await t.apply([{ command: "project.create", args: { name: "Zwei" } }]);
    // Both projects were created in the catalog scope, none is loaded as 'open' by the UI: the store has both.
    expect(Object.keys(t.store.doc.projects)).toHaveLength(2);
    const out = await t.call("read_project", {});
    expect(out).toMatchObject({ ok: false, error: { code: "no_project" } });
    expect(out.error.validValues).toContain(project);
  });
});
