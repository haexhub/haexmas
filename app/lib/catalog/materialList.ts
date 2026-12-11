import { sql } from "drizzle-orm";
import { tables } from "~/database/schemas";
import type { Doc } from "~/lib/document/types";
import type { DocStorage } from "~/lib/document/store";

export interface MaterialView {
  id: string;
  name: string;
  /** The kind in the words of the user, for example Sperrholz. */
  kind: string;
  color: { id: string; name: string; value: string; texture: string | null } | null;
  transparency: "opaque" | "translucent" | "clear" | null;
  defaultThickness: number;
  sheet: { width: number; height: number } | null;
  /** The material's own minimum web in mm; null: the one of the project counts. */
  minWeb: number | null;
  /** Variants in the catalog that use it. */
  variants: number;
  /** Parts in all projects that were made from it (their copy names it). */
  parts: number;
}

/** How many parts in all projects are made from each material, read from the database without loading any project. */
export async function partsPerMaterial(storage: DocStorage): Promise<Map<string, number>> {
  const rows = await storage.orm
    .select({ id: sql<string | null>`json_extract(${tables.parts.fassung}, '$.material.id')`, n: sql<number>`count(*)` })
    .from(tables.parts)
    .groupBy(sql`json_extract(${tables.parts.fassung}, '$.material.id')`);
  return new Map(rows.flatMap((r) => (r.id ? [[r.id, Number(r.n)] as const] : [])));
}

/** The materials of the catalog with what an agent needs to choose one (FR-009, US6), by name. */
export function listMaterials(doc: Doc, parts: ReadonlyMap<string, number>): MaterialView[] {
  const variants = new Map<string, number>();
  for (const v of Object.values(doc.catalogVariants)) if (v.materialId) variants.set(v.materialId, (variants.get(v.materialId) ?? 0) + 1);
  return Object.values(doc.materials)
    .sort((a, b) => a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1))
    .map((m) => {
      const color = doc.colors[m.colorId];
      return {
        id: m.id,
        name: m.name,
        kind: m.kind,
        color: color ? { id: color.id, name: color.name, value: color.value, texture: color.texture || null } : null,
        transparency: color?.transparency ?? null,
        defaultThickness: m.defaultThickness,
        sheet: m.sheetWidth !== null && m.sheetHeight !== null ? { width: m.sheetWidth, height: m.sheetHeight } : null,
        minWeb: m.minWeb,
        variants: variants.get(m.id) ?? 0,
        parts: parts.get(m.id) ?? 0,
      };
    });
}
