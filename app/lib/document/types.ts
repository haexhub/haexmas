import type { tables, TableName } from "~/database/schemas";

export type { TableName };
export type {
  DocPatch,
  Fassung,
  FassungColor,
  FassungMaterial,
  FassungSize,
  Herkunft,
  HistoryPatches,
  Kontur,
  OriginKind,
  Pose,
  Ring,
  Transparency,
} from "./json-types";

/** A row as the document sees it: the table row without the timestamps the store keeps. */
export type Row<K extends TableName> = Omit<
  (typeof tables)[K]["$inferSelect"],
  "createdAt" | "updatedAt"
>;

/**
 * Tables of the document image. The history is not part of it: history entries are the
 * record of document changes, so they are written beside the document, never through it.
 */
export type DocTableName = Exclude<TableName, "history">;

/** The document image `{table: {id: row}}` that commands change and Immer records. */
export type Doc = { [K in DocTableName]: Record<string, Row<K>> };

export type Color = Row<"colors">;
export type Material = Row<"materials">;
export type CatalogItem = Row<"catalogItems">;
export type CatalogItemTag = Row<"catalogItemTags">;
export type CatalogVariant = Row<"catalogVariants">;
export type CatalogVariantColor = Row<"catalogVariantColors">;
export type VariantSource = Row<"variantSources">;
export type CatalogObjectMember = Row<"catalogObjectMembers">;
export type Project = Row<"projects">;
export type Layer = Row<"layers">;
export type TemplateInstance = Row<"templateInstances">;
export type PartObject = Row<"objects">;
export type Part = Row<"parts">;
export type HistoryEntry = Row<"history">;

export const DOC_TABLES = [
  "colors",
  "materials",
  "catalogItems",
  "catalogItemTags",
  "catalogVariants",
  "catalogVariantColors",
  "variantSources",
  "catalogObjectMembers",
  "projects",
  "layers",
  "templateInstances",
  "objects",
  "parts",
] as const satisfies readonly DocTableName[];

export function emptyDoc(): Doc {
  return {
    colors: {},
    materials: {},
    catalogItems: {},
    catalogItemTags: {},
    catalogVariants: {},
    catalogVariantColors: {},
    variantSources: {},
    catalogObjectMembers: {},
    projects: {},
    layers: {},
    templateInstances: {},
    objects: {},
    parts: {},
  };
}
