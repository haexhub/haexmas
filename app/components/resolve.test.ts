import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "../..");
const SHADCN = join(ROOT, "node_modules/@haex-space/ui/components/shadcn");

const pascal = (dir: string) => dir.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase());

/** Names a `Shadcn…` tag may have: the export, or the export behind its folder name. */
function offered(): Set<string> {
  const names = new Set<string>();
  for (const dir of readdirSync(SHADCN, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    let source: string;
    try {
      source = readFileSync(join(SHADCN, dir.name, "index.ts"), "utf8");
    } catch {
      continue;
    }
    for (const [, name] of source.matchAll(/default as (\w+)/g)) {
      names.add(`Shadcn${name}`);
      names.add(`Shadcn${pascal(dir.name)}${name}`);
    }
  }
  return names;
}

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return vueFiles(path);
    return entry.name.endsWith(".vue") ? [path] : [];
  });
}

describe("components of @haex-space/ui", () => {
  it("are all offered by the package (an unknown tag renders as an empty element and only warns in the console)", () => {
    const available = offered();
    const unknown = new Set<string>();
    for (const file of vueFiles(join(ROOT, "app"))) {
      for (const [, tag] of readFileSync(file, "utf8").matchAll(/<(Shadcn\w+)/g)) {
        if (!available.has(tag!)) unknown.add(`${tag} in ${file.slice(ROOT.length + 1)}`);
      }
    }
    expect([...unknown]).toEqual([]);
  });
});
