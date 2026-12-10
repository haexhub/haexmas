import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "../..");
const DESIGN = readFileSync(join(ROOT, "DESIGN.md"), "utf8");

/** Components that are small parts of another one and need no row of their own. */
const WITHOUT_ROW = new Set<string>();

describe("DESIGN.md", () => {
  it("names only paths that exist", () => {
    const paths = [...new Set([...DESIGN.matchAll(/`(app\/[^`*]+)`/g)].map((m) => m[1]!))];
    expect(paths.filter((path) => !existsSync(join(ROOT, path)))).toEqual([]);
  });

  it("has no component that is still marked as planned", () => {
    expect(DESIGN).not.toContain("(geplant)");
  });

  it("has a row for every component of app/components/studio/ (a missing building block is added to the table first)", () => {
    const files = readdirSync(join(ROOT, "app/components/studio")).filter((f) => f.endsWith(".vue") && !WITHOUT_ROW.has(f));
    expect(files.filter((f) => !DESIGN.includes(`app/components/studio/${f}`) && !DESIGN.includes(`\`${f}\``))).toEqual([]);
  });
});
