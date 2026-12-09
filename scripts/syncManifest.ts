// Writes the `tools` block of haextension/manifest.json from app/tools/definitions.ts.
// Run it with `pnpm ext:manifest` after changing a tool definition.
import { readFileSync, writeFileSync } from "node:fs";
import { TOOL_DEFINITIONS } from "../app/tools/definitions.ts";

const path = new URL("../haextension/manifest.json", import.meta.url);
const manifest = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
manifest.tools = TOOL_DEFINITIONS;
writeFileSync(path, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`manifest.json: ${TOOL_DEFINITIONS.length} tools`);
