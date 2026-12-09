import { sql } from "drizzle-orm";
import { tables } from "~/database/schemas";
import type { DocStorage } from "./store";

export interface ProjectSummary {
  id: string;
  name: string;
  updatedAt: string | null;
  parts: number;
  layers: number;
  /** Different materials the parts use. */
  materials: number;
}

const count = (rows: { projectId: string; n: number }[]): Map<string, number> => new Map(rows.map((r) => [r.projectId, Number(r.n)]));

/**
 * The projects with a few counters, read straight from the database without loading any document
 * (Story 7): the list of a vault with hundreds of projects stays cheap.
 */
export async function listProjects(storage: DocStorage): Promise<ProjectSummary[]> {
  const { orm } = storage;
  const projects = await orm.select({ id: tables.projects.id, name: tables.projects.name, updatedAt: tables.projects.updatedAt }).from(tables.projects);
  const parts = await orm
    .select({
      projectId: tables.parts.projectId,
      n: sql<number>`count(*)`,
      materials: sql<number>`count(distinct json_extract(${tables.parts.fassung}, '$.material.id'))`,
    })
    .from(tables.parts)
    .groupBy(tables.parts.projectId);
  const layers = await orm
    .select({ projectId: tables.layers.projectId, n: sql<number>`count(*)` })
    .from(tables.layers)
    .groupBy(tables.layers.projectId);

  const partCount = count(parts);
  const layerCount = count(layers);
  const materialCount = new Map(parts.map((r) => [r.projectId, Number(r.materials)]));
  return projects
    .map((p) => ({
      id: p.id,
      name: p.name,
      updatedAt: p.updatedAt ? new Date(p.updatedAt).toISOString() : null,
      parts: partCount.get(p.id) ?? 0,
      layers: layerCount.get(p.id) ?? 0,
      materials: materialCount.get(p.id) ?? 0,
    }))
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "") || a.name.localeCompare(b.name));
}
