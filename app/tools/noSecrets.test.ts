import { describe, expect, it } from "vitest";
import manifest from "../../haextension/manifest.json";
import { descriptions, propertyNames, type ManifestTool } from "./schemaWalk";

const tools = ((manifest as unknown as { tools?: ManifestTool[] }).tools ?? []) as ManifestTool[];

/** Words that point at credentials, in German and English. Passwords belong in the vault's password manager (FR-066). */
const CREDENTIAL_WORDS =
  /passw|kennwort|secret|geheim|token|api[-_ ]?key|credential|zugangsdat|private[-_ ]?key|login/i;

describe("no tool takes or names credentials (FR-066, SC-014)", () => {
  it("has no property named like a credential", () => {
    for (const tool of tools) {
      expect(propertyNames(tool.inputSchema).filter((n) => CREDENTIAL_WORDS.test(n)), tool.name).toEqual([]);
    }
  });

  it("has no credential word in titles, descriptions or examples", () => {
    for (const tool of tools) {
      const texts = [
        tool.title.de,
        tool.title.en,
        tool.description,
        ...descriptions(tool.inputSchema),
        ...tool.examples.de,
        ...tool.examples.en,
      ];
      expect(texts.filter((t) => CREDENTIAL_WORDS.test(t)), tool.name).toEqual([]);
    }
  });

  it("recognises the words it looks for", () => {
    for (const word of ["password", "Passwort", "apiKey", "access_token", "Zugangsdaten", "secret"]) {
      expect(CREDENTIAL_WORDS.test(word), word).toBe(true);
    }
    expect(CREDENTIAL_WORDS.test("thickness")).toBe(false);
  });
});
