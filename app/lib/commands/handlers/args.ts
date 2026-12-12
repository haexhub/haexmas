import type { CatalogItem, CatalogVariant, Color, Doc, Layer, Material, Part, PartObject, Project, VariantSource } from "~/lib/document/types";
import { isThickness, MAX_THICKNESS } from "~/lib/document/thickness";
import { CommandError, invalid } from "../errors";
import type { Schema } from "../schema";

/** The `color` argument of the commands that put a part into a variant. */
export const colorArg: Schema = {
  type: "string",
  description: "Id of the color, one of those the variant can be had in. Default: the first one.",
};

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

/** A thickness in mm: greater than 0 and at most `MAX_THICKNESS`. The message names the valid range. */
export function checkedThickness(value: number, field: string): number {
  if (!isThickness(value)) throw invalid(`${field} must be greater than 0 and at most ${MAX_THICKNESS} mm, got ${value}.`, `args.${field}`);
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

function notFound(what: string, id: string, field: string, hint: string): CommandError {
  return new CommandError({
    code: "not_found",
    message: `There is no ${what} "${id}". ${hint}`,
    path: `args.${field}`,
  });
}

export function findColor(draft: Doc, id: string, field = "id"): Color {
  const color = draft.colors[id];
  if (!color) throw notFound("color", id, field, "Take the id from search_catalog or read_project.");
  return color;
}

export function findMaterial(draft: Doc, id: string, field = "id"): Material {
  const material = draft.materials[id];
  if (!material) throw notFound("material", id, field, "Take the id from search_catalog or read_project.");
  return material;
}

/** A conflict that names what still depends on the row (contracts/tools.md, `conflict`). */
export function inUse(what: string, name: string, users: string[], field = "id"): CommandError {
  return new CommandError({
    code: "conflict",
    message: `${what} "${name}" is still used by ${users.join(", ")}. Change or delete those first.`,
    path: `args.${field}`,
  });
}

export function findItem(draft: Doc, id: string, field = "item"): CatalogItem {
  const item = draft.catalogItems[id];
  if (!item) throw notFound("catalog item", id, field, "Take the id from search_catalog.");
  return item;
}

export function findVariant(draft: Doc, id: string, field = "id"): CatalogVariant {
  const variant = draft.catalogVariants[id];
  if (!variant) throw notFound("variant", id, field, "Take the id from search_catalog with depth full.");
  return variant;
}

export function findSource(draft: Doc, id: string, field = "id"): VariantSource {
  const source = draft.variantSources[id];
  if (!source) throw notFound("source", id, field, "Take the id from search_catalog with depth full.");
  return source;
}

export function findPart(draft: Doc, id: string, field = "id"): Part {
  const part = draft.parts[id];
  if (!part) throw notFound("part", id, field, "Take the id from read_project.");
  return part;
}

export function findObject(draft: Doc, id: string, field = "id"): PartObject {
  const object = draft.objects[id];
  if (!object) throw notFound("object", id, field, "Take the id from read_project.");
  return object;
}
