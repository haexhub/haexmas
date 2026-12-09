import { invalid } from "~/lib/commands/errors";
import type { BatchCommand } from "~/lib/commands/applyBatch";
import type { Doc } from "~/lib/document/types";
import { CATALOG_SCOPE } from "~/lib/history/history";
import { answerOf, parseCommands } from "./applyCommands";
import { defineTool, type ToolDepsFn, type ToolHandlers } from "./context";
import { agentActor } from "./session";

/** What `delete_items` can delete: the command behind each kind and where its history step goes. */
const KINDS = ["project", "layer", "part", "object", "template_instance", "catalog_item", "variant", "source", "material", "color"] as const;
type Kind = (typeof KINDS)[number];

interface Options {
  deleteParts?: boolean;
  moveToLayer?: string;
  detachParts?: boolean;
}

const COMMAND: Record<Kind, string> = {
  project: "project.delete",
  layer: "layer.delete",
  part: "part.delete",
  object: "object.delete",
  template_instance: "template.remove",
  catalog_item: "catalog.delete_item",
  variant: "variant.delete",
  source: "source.delete",
  material: "material.delete",
  color: "color.delete",
};

function argsFor(kind: Kind, id: string, options: Options): Record<string, unknown> {
  switch (kind) {
    case "project":
      return { project: id };
    case "layer":
      return { id, ...(options.deleteParts ? { deleteParts: true } : {}), ...(options.moveToLayer ? { moveToLayer: options.moveToLayer } : {}) };
    case "template_instance":
      return { instance: id, ...(options.detachParts ? { detachParts: true } : {}) };
    default:
      return { id };
  }
}

/** The project whose history gets the step: the one the deleted things belong to, else the catalog. */
function scopeOf(doc: Doc, items: { kind: Kind; id: string }[]): string {
  const owners = new Set<string>();
  for (const { kind, id } of items) {
    const owner =
      kind === "project" ? id : kind === "layer" ? doc.layers[id]?.projectId : kind === "part" ? doc.parts[id]?.projectId : kind === "object" ? doc.objects[id]?.projectId : kind === "template_instance" ? doc.templateInstances[id]?.projectId : undefined;
    if (owner) owners.add(owner);
  }
  if (owners.size > 1) throw invalid("Delete things of one project per call; the history keeps one step per project.", "items");
  return owners.size === 1 ? [...owners][0]! : CATALOG_SCOPE;
}

export const createDeleteItemsTools = (deps: ToolDepsFn): ToolHandlers => ({
  delete_items: defineTool(async (input) => {
    const actor = agentActor(input);
    if (!Array.isArray(input.items) || input.items.length === 0) throw invalid("items must be a list with at least one { kind, id }.", "items");
    const options = (input.options ?? {}) as Options;
    const items = (input.items as { kind?: unknown; id?: unknown }[]).map((entry, index) => {
      if (!KINDS.includes(entry?.kind as Kind)) throw invalid(`kind must be one of ${KINDS.join(", ")}.`, `items[${index}].kind`, [...KINDS]);
      if (typeof entry.id !== "string" || entry.id === "") throw invalid("id must be the id of the thing to delete.", `items[${index}].id`);
      return { kind: entry.kind as Kind, id: entry.id };
    });
    const kinds = new Set(items.map((i) => i.kind));
    if (options.deleteParts && !kinds.has("layer")) throw invalid("deleteParts applies to layers; there is none in items.", "options.deleteParts");
    if (options.moveToLayer && !kinds.has("layer")) throw invalid("moveToLayer applies to layers; there is none in items.", "options.moveToLayer");
    if (options.detachParts && !kinds.has("template_instance")) throw invalid("detachParts applies to template instances; there is none in items.", "options.detachParts");

    const d = await deps();
    const commands: BatchCommand[] = items.map(({ kind, id }, index) => {
      if (!d.runner.registry.has(COMMAND[kind])) throw invalid(`Deleting a ${kind} is not available yet.`, `items[${index}].kind`);
      return { command: COMMAND[kind], args: argsFor(kind, id, options) };
    });
    parseCommands(commands);
    const out = await d.runner.run({ actor, scope: scopeOf(d.store.doc, items), commands, allowDestructive: true });
    const note = kinds.has("project") ? "A deleted project takes its history with it; the deletion itself is recorded in the catalog history and can be undone there." : undefined;
    return answerOf(out, note);
  }),
});
