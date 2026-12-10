import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "../..");
const STUDIO = join(ROOT, "app/components/studio");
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

/** The markup of a single-file component; tags in the script (generics such as `Record<…>`) are not components. */
function templateOf(source: string): string {
  const start = source.indexOf("<template>");
  const end = source.lastIndexOf("</template>");
  return start === -1 || end === -1 ? "" : source.slice(start, end);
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
      for (const [, tag] of templateOf(readFileSync(file, "utf8")).matchAll(/<(Shadcn\w+)/g)) {
        if (!available.has(tag!)) unknown.add(`${tag} in ${file.slice(ROOT.length + 1)}`);
      }
    }
    expect([...unknown]).toEqual([]);
  });
});

/** Tags Vue and Nuxt provide, or that need no component file. */
const PROVIDED = new Set(["NuxtLayout", "NuxtPage", "NuxtLink", "ClientOnly", "Teleport", "Transition", "TransitionGroup", "KeepAlive", "Suspense", "Component", "Icon"]);

describe("components of this project", () => {
  it("are registered by Nuxt under the name of their file", () => {
    const registry = join(ROOT, ".nuxt/components.d.ts");
    expect(existsSync(registry), "run `pnpm exec nuxt prepare` first").toBe(true);
    const registered = readFileSync(registry, "utf8");
    const missing = readdirSync(STUDIO)
      .filter((f) => f.endsWith(".vue"))
      .map((f) => f.slice(0, -4))
      .filter((name) => !registered.includes(`export const ${name}:`));
    expect(missing).toEqual([]);
  });

  it("are used under the name of their file, or imported (an unknown tag renders as an empty element and only warns in the console)", () => {
    const own = new Set(readdirSync(STUDIO).filter((f) => f.endsWith(".vue")).map((f) => f.slice(0, -4)));
    const unknown = new Set<string>();
    for (const file of vueFiles(join(ROOT, "app"))) {
      const source = readFileSync(file, "utf8");
      const imported = new Set<string>();
      for (const [, names] of source.matchAll(/import\s+(?:type\s+)?([\w{},\s]+?)\s+from\s+["']/g)) {
        for (const name of names!.replace(/[{}]/g, "").split(",")) imported.add(name.trim().split(/\s+as\s+/).pop()!);
      }
      for (const [, tag] of templateOf(source).matchAll(/<([A-Z]\w+)/g)) {
        if (own.has(tag!) || imported.has(tag!) || PROVIDED.has(tag!) || tag!.startsWith("Shadcn") || tag!.startsWith("Ui")) continue;
        unknown.add(`${tag} in ${file.slice(ROOT.length + 1)}`);
      }
    }
    expect([...unknown]).toEqual([]);
  });
});
