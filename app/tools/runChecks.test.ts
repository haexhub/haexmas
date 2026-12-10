import { beforeEach, describe, expect, it } from "vitest";
import { toolFixture } from "~~/tests/helpers/toolDeps";
import { CHECK_KINDS } from "~/lib/checks/types";

let t: Awaited<ReturnType<typeof toolFixture>>;
let project: string;
let layer: string;
let item: string;

beforeEach(async () => {
  t = await toolFixture();
  const out = await t.apply([
    { command: "catalog.seed_defaults" },
    { command: "project.create", args: { name: "Haus", bounds: { width: 300, height: 200 } } },
    { command: "layer.create", args: { project: { ref: "#1.ids[0]" }, name: "Hinten" } },
    { command: "catalog.create_part", args: { name: "Wand", shape: { kind: "rect", width: 40, height: 30 }, variant: { material: "default-material-sperrholz" } } },
  ]);
  project = out.results[1].ids[0];
  layer = out.results[2].ids[0];
  item = out.results[3].ids[0];
});

describe("run_checks", () => {
  it("answers an empty list and the kinds it checked for a design without problems", async () => {
    await t.apply([{ command: "part.place", args: { project, item, layer, place: { x: 100, y: 0 } } }], { project });
    const out = await t.call("run_checks", {});
    expect(out.findings).toEqual([]);
    expect(out.checked).toEqual([...CHECK_KINDS]);
  });

  it("reports a part outside the build space, and no longer once it is moved back (the loop of US5)", async () => {
    const placed = await t.apply([{ command: "part.place", args: { project, item, layer, place: { x: 290, y: 0 } } }], { project });
    const id = placed.results[0].ids[0];
    const first = await t.call("run_checks", { project });
    expect(first.findings).toHaveLength(1);
    expect(first.findings[0]).toMatchObject({ kind: "outside_bounds", severity: "error", itemId: id, at: { x: 305, y: 15 } });

    await t.apply([{ command: "part.update", args: { id, place: { x: 150, y: 0 } } }], { project });
    expect((await t.call("run_checks", { project })).findings).toEqual([]);
  });

  it("limits the checks to the kinds named and names the valid ones for an unknown kind", async () => {
    await t.apply([{ command: "part.place", args: { project, item, layer, place: { x: 290, y: 0 } } }], { project });
    expect((await t.call("run_checks", { project, kinds: ["thin_web"] })).findings).toEqual([]);
    const out = await t.call("run_checks", { project, kinds: ["nope"] });
    expect(out.error).toMatchObject({ code: "invalid_input", path: "kinds[0]", validValues: [...CHECK_KINDS] });
  });
});
