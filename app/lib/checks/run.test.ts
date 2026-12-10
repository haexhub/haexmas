import { beforeAll, describe, expect, it } from "vitest";
import { FIXTURE_PROJECT, loadProject } from "~~/tests/helpers/loadProject";
import { initGeometry } from "~/lib/geometry/clipperAdapter";
import { CHECK_KINDS } from "./types";
import { runChecks } from "./run";

beforeAll(initGeometry);

describe("runChecks on the fixtures (SC-006)", () => {
  it("finds every built-in error with the part and the place", async () => {
    const { findings, checked } = await runChecks(loadProject("known-errors"), FIXTURE_PROJECT);
    expect(checked).toEqual([...CHECK_KINDS]);
    const byKind = (kind: string) => findings.filter((f) => f.kind === kind).map((f) => f.itemId);
    expect(byKind("outside_bounds")).toEqual(["outside"]);
    expect(byKind("loose_island")).toEqual(["island"]);
    expect(byKind("thin_web")).toEqual(["thin"]);
    expect(byKind("invalid_contour")).toEqual(["bowtie"]);
    expect(byKind("sheet_format")).toEqual(["big"]);
    expect(byKind("size_not_offered")).toEqual(["badsize"]);
    expect(byKind("missing_variant_or_layer").sort()).toEqual(["nolayer", "novariant"]);
    expect(byKind("overlap_same_depth")).toEqual(["a"]);
    expect(findings).toHaveLength(9);
    for (const f of findings) {
      expect(Number.isFinite(f.at.x) && Number.isFinite(f.at.y)).toBe(true);
      expect(f.message.length).toBeGreaterThan(10);
    }
  });

  it("puts errors before hints and gives each finding its own stable id", async () => {
    const { findings } = await runChecks(loadProject("known-errors"), FIXTURE_PROJECT);
    const severities = findings.map((f) => f.severity);
    expect(severities.lastIndexOf("error")).toBeLessThan(severities.indexOf("hint"));
    expect(new Set(findings.map((f) => f.id)).size).toBe(findings.length);
    expect((await runChecks(loadProject("known-errors"), FIXTURE_PROJECT)).findings.map((f) => f.id)).toEqual(findings.map((f) => f.id));
  });

  it("reports nothing for the clean project", async () => {
    expect((await runChecks(loadProject("clean"), FIXTURE_PROJECT)).findings).toEqual([]);
  });

  it("no longer lists an error once it is fixed", async () => {
    const doc = loadProject("known-errors");
    doc.parts.outside!.x = 20;
    doc.parts.island!.fassung.contour = { rings: doc.parts.island!.fassung.contour.rings.slice(0, 2) };
    doc.parts.nolayer!.layerId = "l2";
    const kinds = (await runChecks(doc, FIXTURE_PROJECT)).findings.map((f) => f.kind);
    expect(kinds).not.toContain("outside_bounds");
    expect(kinds).not.toContain("loose_island");
    expect(kinds).toContain("thin_web");
    expect((await runChecks(doc, FIXTURE_PROJECT)).findings).toHaveLength(6);
  });

  it("runs only the kinds asked for and refuses an unknown one with the valid ones", async () => {
    const out = await runChecks(loadProject("known-errors"), FIXTURE_PROJECT, ["thin_web", "loose_island"]);
    expect(out.checked).toEqual(["loose_island", "thin_web"]);
    expect(new Set(out.findings.map((f) => f.kind))).toEqual(new Set(["loose_island", "thin_web"]));
    await expect(runChecks(loadProject("clean"), FIXTURE_PROJECT, ["thin_webb"])).rejects.toMatchObject({ code: "invalid_input", validValues: [...CHECK_KINDS] });
  });

  it("refuses a project that does not exist", async () => {
    await expect(runChecks(loadProject("clean"), "nope")).rejects.toThrow(/no project/);
  });
});
