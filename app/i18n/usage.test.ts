import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import de from "./locales/de.json";

type Tree = { [key: string]: string | Tree };

const APP = join(__dirname, "..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" ? [] : files(path);
    return /\.(vue|ts)$/.test(name) && !/\.test\.ts$/.test(name) ? [path] : [];
  });
}

const has = (tree: Tree, key: string): boolean => {
  let node: string | Tree | undefined = tree;
  for (const part of key.split(".")) node = typeof node === "object" ? node[part] : undefined;
  return typeof node === "string";
};

/** Text between tags and in label-like attributes that is not a message. */
function hardText(template: string): string[] {
  const clean = template.replace(/<!--[\s\S]*?-->/g, "").replace(/\{\{[\s\S]*?\}\}/g, "");
  const between = [...clean.matchAll(/>([^<>]*[A-Za-zÄÖÜäöüß]{2,}[^<>]*)</g)].map((m) => m[1]!.trim());
  const attributes = [...clean.matchAll(/\s(?:label|placeholder|title|aria-label|alt)="([A-Za-zÄÖÜ][^"]*)"/g)].map((m) => m[1]!);
  return [...between, ...attributes];
}

const sources = files(APP).map((path) => ({ path: path.slice(APP.length + 1), text: readFileSync(path, "utf8") }));

describe("i18n usage (SC-016)", () => {
  it("notices text that is not a message", () => {
    expect(hardText('<p>Hallo Welt</p><UiInput label="Name" :label="$t(\'a.b\')" /><span>{{ $t("a.b") }}</span>')).toEqual(["Hallo Welt", "Name"]);
  });

  it("has a message for every key the code asks for", () => {
    const missing: string[] = [];
    for (const { path, text } of sources) {
      for (const match of text.matchAll(/(?<![\w.])\$?t\(\s*["']([A-Za-z][\w]*(?:\.[\w]+)+)["']/g)) {
        if (!has(de as Tree, match[1]!)) missing.push(`${path}: ${match[1]}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("writes no visible text into a template without a message", () => {
    const hard: string[] = [];
    for (const { path, text } of sources.filter((s) => s.path.endsWith(".vue"))) {
      const template = /<template>([\s\S]*)<\/template>\s*<script/.exec(text)?.[1] ?? "";
      for (const found of hardText(template)) hard.push(`${path}: ${found}`);
    }
    expect(hard).toEqual([]);
  });
});
