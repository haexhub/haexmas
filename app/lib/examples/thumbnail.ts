import { applyBatch } from "~/lib/commands/applyBatch";
import { createRegistry } from "~/lib/commands/handlers";
import { emptyDoc } from "~/lib/document/types";
import { renderThumbnail } from "~/lib/render/thumbnail";
import { getExample } from "./index";

/**
 * What an example project looks like, drawn before anyone makes it: the example is built in a document in
 * memory, with the same command that makes the real project, and that project is drawn. Nothing is saved.
 */
export function exampleThumbnail(id: string): string {
  if (!getExample(id)) return "";
  let n = 0;
  const out = applyBatch(
    emptyDoc(),
    createRegistry(),
    { commands: [{ command: "project.create_example", args: { example: id } }], actor: { kind: "user", name: "" }, allowDestructive: false },
    { newId: () => `example-${++n}` },
  );
  return renderThumbnail(out.doc, out.results[0]!.ids[0]!);
}
