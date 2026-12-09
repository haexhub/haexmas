import { describe, expect, it } from "vitest";
import manifest from "../../haextension/manifest.json";
import { TOOL_DEFINITIONS } from "./definitions";
import { TOOL_EFFECTS } from "./effects";
import { createTools } from "./index";
import { hasFraction, inSubset, type ManifestTool } from "./schemaWalk";

const tools = ((manifest as unknown as { tools?: ManifestTool[] }).tools ?? []) as ManifestTool[];
const handlers = createTools(async () => {
  throw new Error("no stores in this test");
});

describe("the permissions in the manifest", () => {
  it("name no database, file, shell or network access (FR-002, SC-014)", () => {
    const permissions = manifest.permissions as Record<string, unknown[]>;
    for (const kind of ["database", "filesystem", "shell", "http"]) {
      expect(permissions[kind] ?? [], kind).toEqual([]);
    }
  });
});

describe("the tools declared in the manifest", () => {
  it("follow the format rules of the host (haex-vault spec 018)", () => {
    expect(tools.length).toBeLessThanOrEqual(32);
    expect(new Set(tools.map((t) => t.name)).size).toBe(tools.length);
    for (const tool of tools) {
      expect(tool.name, tool.name).toMatch(/^[a-z][a-z0-9_]{0,31}$/);
      for (const language of ["de", "en"] as const) {
        expect(tool.title[language].length, `${tool.name} title ${language}`).toBeGreaterThanOrEqual(1);
        expect(tool.title[language].length).toBeLessThanOrEqual(80);
        expect(tool.examples[language].length, `${tool.name} examples ${language}`).toBeGreaterThanOrEqual(1);
        expect(tool.examples[language].length).toBeLessThanOrEqual(10);
        for (const sentence of tool.examples[language]) {
          expect(sentence.length).toBeGreaterThanOrEqual(1);
          expect(sentence.length).toBeLessThanOrEqual(200);
        }
      }
      expect(tool.description.length).toBeGreaterThanOrEqual(1);
      expect(tool.description.length).toBeLessThanOrEqual(1024);
      expect(tool.inputSchema.type).toBe("object");
      expect(inSubset(tool.inputSchema), `${tool.name} schema subset`).toBe(true);
      expect(hasFraction(tool.inputSchema), `${tool.name} has no fractions`).toBe(false);
    }
  });

  it("are among the nine tools of contracts/tools.md, with the effect set there", () => {
    for (const tool of tools) {
      expect(Object.keys(TOOL_EFFECTS), tool.name).toContain(tool.name);
      expect(tool.effect, tool.name).toBe(TOOL_EFFECTS[tool.name as keyof typeof TOOL_EFFECTS]);
    }
  });

  it("make only delete_items destructive", () => {
    const destructive = Object.entries(TOOL_EFFECTS).filter(([, effect]) => effect === "destructive");
    expect(destructive.map(([name]) => name)).toEqual(["delete_items"]);
  });

  it("match the handlers one to one", () => {
    expect(Object.keys(handlers).sort()).toEqual(tools.map((t) => t.name).sort());
  });

  it("declare all nine tools", () => {
    expect(tools.map((t) => t.name).sort()).toEqual(Object.keys(TOOL_EFFECTS).sort());
  });

  it("are the ones in app/tools/definitions.ts (run `pnpm ext:manifest` after changing them)", () => {
    expect(tools).toEqual(JSON.parse(JSON.stringify(TOOL_DEFINITIONS)));
  });

  it("ask the changing tools for agent and brief (FR-029), and no reading tool", () => {
    for (const tool of tools) {
      const required = tool.inputSchema.required ?? [];
      if (tool.effect === "read" || tool.name === "undo_redo") expect(required, tool.name).not.toContain("brief");
      else expect(required, tool.name).toEqual(expect.arrayContaining(["agent", "brief"]));
    }
  });
});
