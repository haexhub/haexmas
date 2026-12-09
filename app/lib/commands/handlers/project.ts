import { removeRow } from "~/lib/document/rows";
import { invalid } from "../errors";
import type { CommandDef } from "../registry";
import type { Schema } from "../schema";
import { findProject, positive, text } from "./args";

const boundsSchema: Schema = {
  type: "object",
  description: "Build space of the project in mm.",
  required: ["width", "height"],
  properties: {
    width: { type: "number", description: "Width in mm, greater than 0." },
    height: { type: "number", description: "Height in mm, greater than 0." },
  },
};

const projectId = { type: "string", description: "Id of the project." } as const;

export const projectCommands: CommandDef[] = [
  {
    name: "project.create",
    effect: "change",
    actors: "both",
    description: { de: "Legt ein Projekt an", en: "Creates a project" },
    input: {
      type: "object",
      required: ["name"],
      properties: {
        name: { type: "string", description: "Name of the project, not empty." },
        bounds: boundsSchema,
      },
    },
    run(draft, args: { name: string; bounds?: { width: number; height: number } }, ctx) {
      const name = text(args.name, "name");
      if (args.bounds) {
        positive(args.bounds.width, "bounds.width");
        positive(args.bounds.height, "bounds.height");
      }
      const id = ctx.newId();
      draft.projects[id] = {
        id,
        name,
        boundsW: args.bounds?.width ?? null,
        boundsH: args.bounds?.height ?? null,
        minWeb: 1.5,
        stepSmall: 0.5,
        stepLarge: 5,
        grid: 5,
      };
      return { ids: [id], summary: `Project "${name}" created` };
    },
  },
  {
    name: "project.open",
    effect: "read",
    actors: "both",
    description: {
      de: "Prüft, dass ein Projekt geöffnet ist, und nennt seinen Stand",
      en: "Checks that a project is open and reports its state",
    },
    input: { type: "object", required: ["project"], properties: { project: projectId } },
    // Loading the rows is done before the command runs (the session loads the project, see
    // DocumentStore.loadProject); the command answers from what is loaded.
    run(draft, args: { project: string }) {
      const project = findProject(draft, args.project);
      const layers = Object.values(draft.layers).filter((l) => l.projectId === project.id).length;
      const parts = Object.values(draft.parts).filter((p) => p.projectId === project.id).length;
      return {
        ids: [project.id],
        summary: `Project "${project.name}": ${layers} layers, ${parts} parts`,
        data: { id: project.id, name: project.name, layers, parts },
      };
    },
  },
  {
    name: "project.rename",
    effect: "change",
    actors: "both",
    description: { de: "Benennt ein Projekt um", en: "Renames a project" },
    input: {
      type: "object",
      required: ["project", "name"],
      properties: { project: projectId, name: { type: "string", description: "New name, not empty." } },
    },
    run(draft, args: { project: string; name: string }) {
      const project = findProject(draft, args.project);
      project.name = text(args.name, "name");
      return { ids: [project.id], summary: `Renamed to "${project.name}"` };
    },
  },
  {
    name: "project.set_bounds",
    effect: "change",
    actors: "both",
    description: { de: "Setzt den Bauraum des Projekts", en: "Sets the build space of the project" },
    input: {
      type: "object",
      required: ["project", "width", "height"],
      properties: {
        project: projectId,
        width: { type: "number", description: "Width in mm, greater than 0." },
        height: { type: "number", description: "Height in mm, greater than 0." },
      },
    },
    run(draft, args: { project: string; width: number; height: number }) {
      const project = findProject(draft, args.project);
      project.boundsW = positive(args.width, "width");
      project.boundsH = positive(args.height, "height");
      return { ids: [project.id], summary: `Build space ${args.width} x ${args.height} mm` };
    },
  },
  {
    name: "project.set_settings",
    effect: "change",
    actors: "both",
    description: {
      de: "Setzt Mindeststegbreite, Schrittweiten und Raster des Projekts",
      en: "Sets the minimum web width, step sizes and grid of the project",
    },
    input: {
      type: "object",
      required: ["project"],
      properties: {
        project: projectId,
        minWeb: { type: "number", description: "Minimum web width in mm, greater than 0 (default 1.5)." },
        stepSmall: { type: "number", description: "Small arrow-key step in mm, greater than 0." },
        stepLarge: { type: "number", description: "Large arrow-key step in mm, greater than 0." },
        grid: { type: "number", description: "Snap grid in mm, greater than 0." },
      },
    },
    run(draft, args: { project: string; minWeb?: number; stepSmall?: number; stepLarge?: number; grid?: number }) {
      const project = findProject(draft, args.project);
      const fields = ["minWeb", "stepSmall", "stepLarge", "grid"] as const;
      const given = fields.filter((field) => args[field] !== undefined);
      if (given.length === 0) {
        throw invalid("Give at least one setting to change.", "args", [...fields]);
      }
      for (const field of given) project[field] = positive(args[field]!, field);
      return { ids: [project.id], summary: `Changed ${given.join(", ")}` };
    },
  },
  {
    name: "project.delete",
    effect: "destructive",
    actors: "both",
    description: {
      de: "Löscht ein Projekt mit allen Ebenen, Teilen und seinem Verlauf",
      en: "Deletes a project with all its layers, parts and its history",
    },
    input: { type: "object", required: ["project"], properties: { project: projectId } },
    run(draft, args: { project: string }) {
      const project = findProject(draft, args.project);
      for (const table of ["parts", "objects", "templateInstances", "layers"] as const) {
        const rows = draft[table] as Record<string, { projectId: string }>;
        for (const [id, row] of Object.entries(rows)) if (row.projectId === project.id) removeRow(rows, id);
      }
      removeRow(draft.projects, project.id);
      return {
        ids: [project.id],
        summary: `Project "${project.name}" deleted. Its history is gone and cannot be undone.`,
      };
    },
  },
];
