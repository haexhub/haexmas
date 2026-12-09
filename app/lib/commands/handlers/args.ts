import type { Doc, Layer, Project } from "~/lib/document/types";
import { CommandError, invalid } from "../errors";

/** Checks the schema subset cannot express, shared by the command handlers. Paths are `args.<field>`. */

export function text(value: string, field: string): string {
  const trimmed = value.trim();
  if (trimmed === "") throw invalid(`${field} must not be empty.`, `args.${field}`);
  return trimmed;
}

export function positive(value: number, field: string): number {
  if (!(value > 0)) throw invalid(`${field} must be greater than 0, got ${value}.`, `args.${field}`);
  return value;
}

export function nonNegative(value: number, field: string): number {
  if (!(value >= 0)) throw invalid(`${field} must not be negative, got ${value}.`, `args.${field}`);
  return value;
}

export function findProject(draft: Doc, id: string, field = "project"): Project {
  const project = draft.projects[id];
  if (!project) {
    throw new CommandError({
      code: "not_found",
      message: `There is no project "${id}". Take the id from list_projects.`,
      path: `args.${field}`,
    });
  }
  return project;
}

export function findLayer(draft: Doc, id: string, field = "id"): Layer {
  const layer = draft.layers[id];
  if (!layer) {
    throw new CommandError({
      code: "not_found",
      message: `There is no layer "${id}". Take the id from read_project.`,
      path: `args.${field}`,
    });
  }
  return layer;
}

/** The layers of a project, back to front. */
export function projectLayers(draft: Doc, projectId: string): Layer[] {
  return Object.values(draft.layers)
    .filter((layer) => layer.projectId === projectId)
    .sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : 1));
}
