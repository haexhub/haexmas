import { beforeAll, describe, expect, it } from "vitest";
import { agent, runCommands, user } from "~~/tests/helpers/batch";
import { checkProject } from "~/lib/checks/run";
import { initGeometry } from "~/lib/geometry/clipperAdapter";
import { readProject } from "~/lib/document/projectView";
import { emptyDoc } from "~/lib/document/types";
import { EXAMPLES } from "./index";

beforeAll(initGeometry);

/** Ids start after those of an earlier call on the same document, as the real ids are all different. */
const make = (example: string, doc = emptyDoc(), actor = user, name?: string) =>
  runCommands([{ command: "project.create_example", args: { example, ...(name ? { name } : {}) } }], doc, actor, false, Object.keys(doc.projects).length * 1000);

describe("the example projects (FR-004)", () => {
  it("has one with the template and one entirely without", async () => {
    const withTemplate = make("schwibbogen");
    const without = make("stern");
    expect(Object.keys(withTemplate.doc.templateInstances)).toHaveLength(1);
    expect(Object.keys(without.doc.templateInstances)).toHaveLength(0);
    expect(EXAMPLES.map((e) => e.id)).toEqual(["schwibbogen", "stern"]);
  });

  it.each(EXAMPLES.map((e) => e.id))("%s loads completely and the checks find no error and no hint", (id) => {
    const out = make(id);
    const projectId = out.results[0]!.ids[0]!;
    const view = readProject(out.doc, projectId);
    expect(view.totalParts).toBeGreaterThan(1);
    expect(view.layers.length).toBeGreaterThan(1);
    expect(view.project.bounds).not.toBeNull();
    expect(checkProject(out.doc, projectId).findings).toEqual([]);
  });

  it("makes the stern from two layers and two materials", () => {
    const out = make("stern");
    const projectId = out.results[0]!.ids[0]!;
    const view = readProject(out.doc, projectId);
    expect(view.layers).toHaveLength(2);
    expect(new Set(Object.values(out.doc.parts).map((p) => p.fassung.material.id)).size).toBe(2);
  });

  it("makes every catalog part it needs, with a variant, and the materials and colors", () => {
    const out = make("schwibbogen");
    expect(Object.keys(out.doc.materials).length).toBeGreaterThan(0);
    const items = Object.values(out.doc.catalogItems).filter((i) => i.originSource?.startsWith("Beispielprojekt"));
    expect(items.map((i) => i.name).sort()).toEqual(["Boden", "Haus", "Stern (fünfzackig)", "Tanne"].sort());
    for (const item of items) expect(Object.values(out.doc.catalogVariants).some((v) => v.itemId === item.id)).toBe(true);
  });

  it("shows wood as wood: plywood parts carry the texture of the color Natur, clear acryl none (SC-007)", () => {
    const out = make("schwibbogen");
    const view = readProject(out.doc, out.results[0]!.ids[0]!);
    const colors = Object.values(out.doc.parts).map((p) => p.fassung.color);
    const natural = colors.filter((c) => c.id === "default-color-natur");
    expect(natural.length).toBeGreaterThan(0);
    for (const c of natural) expect(c.texture).toBe("wood-light");
    for (const c of colors.filter((c) => c.id === "default-color-klar")) expect(c.texture).toBeNull();
    expect(view.totalParts).toBeGreaterThan(1);
  });

  it("is one step and one result", () => {
    expect(make("schwibbogen").results).toHaveLength(1);
  });

  it("finds the catalog parts again for a second project, and for the other example", () => {
    const first = make("schwibbogen");
    const second = make("schwibbogen", first.doc, user, "Noch einer");
    // The template makes a catalog part of its own for every instance; the parts of the example are found again.
    const own = (doc: typeof first.doc) => Object.values(doc.catalogItems).filter((i) => i.originSource?.startsWith("Beispielprojekt")).map((i) => i.id);
    expect(own(second.doc)).toEqual(own(first.doc));
    expect(Object.keys(second.doc.projects)).toHaveLength(2);
    expect(Object.values(second.doc.projects).map((p) => p.name).sort()).toEqual(["Noch einer", "Schwibbogen mit Vorlage"]);
    const both = make("stern", second.doc);
    expect(own(both.doc).length).toBe(own(second.doc).length + 2);
  });

  it("names a wrong example with the valid ones", () => {
    expect(() => runCommands([{ command: "project.create_example", args: { example: "nope" } }])).toThrow(expect.objectContaining({ code: "invalid_input", validValues: ["schwibbogen", "stern"] }));
  });

  it("is offered to agents too, and takes the catalog as it is", () => {
    const first = make("stern");
    const out = make("schwibbogen", first.doc, agent);
    expect(out.results[0]!.summary).toContain("Arch with template");
  });
});
