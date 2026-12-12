import { beforeAll, describe, expect, it } from "vitest";
import { createTestStorage } from "~~/tests/helpers/testDb";
import { runCommands } from "~~/tests/helpers/batch";
import { projectThumbnail } from "~/lib/document/projectThumbnail";
import { exampleThumbnail } from "~/lib/examples/thumbnail";
import { EXAMPLES } from "~/lib/examples";
import { initGeometry } from "~/lib/geometry/clipperAdapter";
import { emptyDoc } from "~/lib/document/types";
import { renderThumbnail } from "./thumbnail";

beforeAll(initGeometry);

describe("renderThumbnail", () => {
  it("draws the parts of a project in their colors and leaves the size to the tile", () => {
    const out = runCommands([{ command: "project.create_example", args: { example: "stern" } }]);
    const svg = renderThumbnail(out.doc, out.results[0]!.ids[0]!);
    expect(svg).toMatch(/^<svg [^>]*viewBox="0 0 200 200"/);
    expect(svg).not.toContain("mm");
    // The grain of a texture is made of paths too; the parts are the paths outside the patterns.
    expect(svg.replace(/<pattern[\s\S]*?<\/pattern>/g, "").match(/<path /g)).toHaveLength(2);
    expect(svg).toContain("fill=");
  });

  it("is empty for a project without parts", () => {
    const out = runCommands([{ command: "project.create", args: { name: "Leer" } }]);
    expect(renderThumbnail(out.doc, out.results[0]!.ids[0]!)).toBe("");
  });

  it("is empty for a project that does not exist", () => {
    expect(renderThumbnail(emptyDoc(), "nope")).toBe("");
  });
});

describe("exampleThumbnail", () => {
  it.each(EXAMPLES.map((e) => e.id))("draws the example %s without saving anything", (id) => {
    const svg = exampleThumbnail(id);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("<path");
  });

  it("draws the wood of the schwibbogen example with its texture", () => {
    expect(exampleThumbnail("schwibbogen")).toContain("<pattern");
  });

  it("is empty for an example that does not exist", () => {
    expect(exampleThumbnail("nope")).toBe("");
  });
});

describe("projectThumbnail", () => {
  it("reads one project from the database and draws it", async () => {
    const storage = await createTestStorage();
    const { createServices, startServices } = await import("~/lib/studio/services");
    const services = createServices(storage);
    await startServices(services);
    const out = await services.runner.run({ actor: { kind: "user", name: "" }, commands: [{ command: "project.create_example", args: { example: "stern" } }] });
    const id = out.results[0]!.ids[0]!;
    expect((await projectThumbnail(storage, id)).startsWith("<svg")).toBe(true);
    expect(await projectThumbnail(storage, "missing")).toBe("");
    // Drawing it did not touch the open document.
    expect(Object.keys(services.store.doc.projects)).toContain(id);
  });
});
