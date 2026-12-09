import { CommandError } from "~/lib/commands/errors";
import { historyCommands } from "~/lib/commands/handlers/history";
import { CommandRegistry } from "~/lib/commands/registry";
import { removeRow } from "~/lib/document/rows";
import { layer, part, project } from "./builders";

/** A small registry for integration tests of the runner and the history. */
export function testRegistry(): CommandRegistry {
  const registry = new CommandRegistry();
  for (const def of historyCommands) registry.register(def);
  return registry
    .register({
      name: "project.create",
      effect: "change",
      actors: "both",
      description: { de: "Projekt anlegen", en: "Create project" },
      input: { type: "object", required: ["name"], properties: { name: { type: "string" } } },
      run(draft, args: { name: string }, ctx) {
        const id = ctx.newId();
        draft.projects[id] = project({ id, name: args.name });
        draft.layers[`${id}-l`] = layer({ id: `${id}-l`, projectId: id });
        return { ids: [id], summary: `Project ${args.name}` };
      },
    })
    .register({
      name: "project.rename",
      effect: "change",
      actors: "both",
      description: { de: "Umbenennen", en: "Rename" },
      input: { type: "object", required: ["id", "name"], properties: { id: { type: "string" }, name: { type: "string" } } },
      run(draft, args: { id: string; name: string }) {
        const target = draft.projects[args.id];
        if (!target) throw new CommandError({ code: "not_found", message: `No project ${args.id}.`, path: "args.id" });
        target.name = args.name;
        return { ids: [args.id], summary: `Renamed to ${args.name}` };
      },
    })
    .register({
      name: "part.add",
      effect: "change",
      actors: "both",
      description: { de: "Teil anlegen", en: "Add part" },
      input: { type: "object", required: ["project"], properties: { project: { type: "string" }, x: { type: "number" } } },
      run(draft, args: { project: string; x?: number }, ctx) {
        const id = ctx.newId();
        draft.parts[id] = part({ id, projectId: args.project, layerId: `${args.project}-l`, x: args.x ?? 0 });
        return { ids: [id], summary: "Part added" };
      },
    })
    .register({
      name: "part.move",
      effect: "change",
      actors: "both",
      description: { de: "Teil verschieben", en: "Move part" },
      input: { type: "object", required: ["id", "x"], properties: { id: { type: "string" }, x: { type: "number" } } },
      run(draft, args: { id: string; x: number }) {
        const target = draft.parts[args.id];
        if (!target) throw new CommandError({ code: "not_found", message: `No part ${args.id}.`, path: "args.id" });
        target.x = args.x;
        return { ids: [args.id], summary: `Moved to ${args.x}` };
      },
    })
    .register({
      name: "project.delete",
      effect: "destructive",
      actors: "both",
      description: { de: "Projekt löschen", en: "Delete project" },
      input: { type: "object", required: ["id"], properties: { id: { type: "string" } } },
      run(draft, args: { id: string }) {
        removeRow(draft.projects, args.id);
        for (const [id, l] of Object.entries(draft.layers)) if (l.projectId === args.id) removeRow(draft.layers, id);
        for (const [id, p] of Object.entries(draft.parts)) if (p.projectId === args.id) removeRow(draft.parts, id);
        return { ids: [args.id], summary: "Project deleted" };
      },
    });
}
