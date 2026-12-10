import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { emptyDoc, type Doc } from "~/lib/document/types";

/** Id of the project in every fixture of `tests/fixtures/projects`. */
export const FIXTURE_PROJECT = "p1";

/** A fixture as the document image it stands for; tables the file leaves out are empty. */
export function loadProject(name: string): Doc {
  const text = readFileSync(fileURLToPath(new URL(`../fixtures/projects/${name}.json`, import.meta.url)), "utf8");
  return { ...emptyDoc(), ...(JSON.parse(text) as Partial<Doc>) };
}
