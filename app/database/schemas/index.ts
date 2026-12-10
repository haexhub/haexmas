import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { getTableName } from "@haex-space/vault-sdk";
import manifest from "../../../haextension/manifest.json";
import packageJson from "../../../package.json";
import type {
  Fassung,
  HistoryPatches,
  Herkunft,
  Kontur,
  Pose,
  Transparency,
} from "~/lib/document/json-types";

/**
 * Tables of haex-mas (data-model.md). Every field that someone can change on its own has its
 * own column, because the vault merges column by column. The rules of the data model (positive
 * thickness, price not negative, unique tag per item, ...) are enforced by the command
 * validators and their tests, not by SQL constraints: a constraint could reject a row that
 * arrives from another device.
 */
const tableName = (name: string) => getTableName(manifest.publicKey, packageJson.name, name);

const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp" }).default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .default(sql`(unixepoch())`)
    .$onUpdate(() => new Date()),
};

const flag = (name: string, fallback = false) =>
  integer(name, { mode: "boolean" }).notNull().default(fallback);

// ---------------------------------------------------------------- Catalog

export const colors = sqliteTable(tableName("colors"), {
  id: text().primaryKey(),
  name: text().notNull(),
  value: text().notNull(),
  transparency: text().$type<Transparency>().notNull().default("opaque"),
  /** Key of a bundled texture. Empty or null: none. An unknown key is read and drawn plain, never written by a command. */
  texture: text(),
  ...timestamps,
});

export const materials = sqliteTable(tableName("materials"), {
  id: text().primaryKey(),
  name: text().notNull(),
  kind: text().notNull(),
  colorId: text("color_id").notNull(),
  defaultThickness: real("default_thickness").notNull(),
  sheetWidth: real("sheet_width"),
  sheetHeight: real("sheet_height"),
  minWeb: real("min_web"),
  ...timestamps,
});

export const catalogItems = sqliteTable(
  tableName("catalog_items"),
  {
  id: text().primaryKey(),
  itemKind: text("item_kind").$type<"part" | "object">().notNull(),
  name: text().notNull(),
  partKind: text("part_kind").notNull().default("plate"),
  contour: text({ mode: "json" }).$type<Kontur>(),
  width: real().notNull().default(0),
  height: real().notNull().default(0),
  preview: text().notNull().default(""),
  originKind: text("origin_kind").$type<Herkunft["kind"]>().notNull(),
  originSource: text("origin_source"),
  originAuthor: text("origin_author"),
  originLicense: text("origin_license"),
  originAgent: text("origin_agent"),
  originBrief: text("origin_brief"),
  templateKey: text("template_key"),
  revision: integer().notNull().default(1),
  ...timestamps,
  },
  (t) => [
  index(tableName("catalog_items_name_idx")).on(t.name),
  ],
);

export const catalogItemTags = sqliteTable(
  tableName("catalog_item_tags"),
  {
  /** Deterministic: `${itemId}:${tagKey}`, so the same tag added on two devices is one row. */
  id: text().primaryKey(),
  itemId: text("item_id").notNull(),
  tag: text().notNull(),
  tagKey: text("tag_key").notNull(),
  ...timestamps,
  },
  (t) => [
  index(tableName("catalog_item_tags_item_idx")).on(t.itemId),
  index(tableName("catalog_item_tags_key_idx")).on(t.tagKey),
  ],
);

export const catalogVariants = sqliteTable(
  tableName("catalog_variants"),
  {
  id: text().primaryKey(),
  itemId: text("item_id").notNull(),
  position: integer().notNull().default(0),
  materialId: text("material_id"),
  /** Mirror of the first color of `catalog_variant_colors` (null without one), for devices that do not know that table. */
  colorId: text("color_id"),
  sizeMode: text("size_mode").$type<"free" | "fixed">().notNull().default("free"),
  sizeMinW: real("size_min_w"),
  sizeMinH: real("size_min_h"),
  sizeMaxW: real("size_max_w"),
  sizeMaxH: real("size_max_h"),
  sizes: text({ mode: "json" }).$type<[number, number][]>().notNull().default([]),
  ...timestamps,
  },
  (t) => [
  index(tableName("catalog_variants_item_idx")).on(t.itemId),
  ],
);

/**
 * A color a variant can be had in. The id is deterministic (`${variantId}:${colorId}`), so the same
 * color added on two devices is one row and the two additions merge. The first by `position`, then by
 * `id`, is the default color; gaps in `position` are allowed.
 */
export const catalogVariantColors = sqliteTable(
  tableName("catalog_variant_colors"),
  {
  id: text().primaryKey(),
  variantId: text("variant_id").notNull(),
  colorId: text("color_id").notNull(),
  position: integer().notNull().default(0),
  ...timestamps,
  },
  (t) => [
  index(tableName("catalog_variant_colors_variant_idx")).on(t.variantId),
  index(tableName("catalog_variant_colors_color_idx")).on(t.colorId),
  ],
);

export const variantSources = sqliteTable(
  tableName("variant_sources"),
  {
  id: text().primaryKey(),
  variantId: text("variant_id").notNull(),
  position: integer().notNull().default(0),
  name: text(),
  url: text(),
  orderNo: text("order_no"),
  note: text(),
  priceMinor: integer("price_minor"),
  currency: text(),
  ...timestamps,
  },
  (t) => [
  index(tableName("variant_sources_variant_idx")).on(t.variantId),
  ],
);

export const catalogObjectMembers = sqliteTable(
  tableName("catalog_object_members"),
  {
  id: text().primaryKey(),
  objectId: text("object_id").notNull(),
  itemId: text("item_id").notNull(),
  variantId: text("variant_id").notNull(),
  /** The color of this part in the object; null is the first color of its variant. */
  colorId: text("color_id"),
  dx: real().notNull().default(0),
  dy: real().notNull().default(0),
  rotation: real().notNull().default(0),
  scaleX: real("scale_x").notNull().default(1),
  scaleY: real("scale_y").notNull().default(1),
  mirror: flag("mirror"),
  layerOffset: integer("layer_offset").notNull().default(0),
  depthOffset: real("depth_offset").notNull().default(0),
  ownThickness: real("own_thickness"),
  ...timestamps,
  },
  (t) => [
  index(tableName("catalog_object_members_object_idx")).on(t.objectId),
  ],
);

// ---------------------------------------------------------------- Project

export const projects = sqliteTable(tableName("projects"), {
  id: text().primaryKey(),
  name: text().notNull(),
  boundsW: real("bounds_w"),
  boundsH: real("bounds_h"),
  minWeb: real("min_web").notNull().default(1.5),
  stepSmall: real("step_small").notNull().default(0.5),
  stepLarge: real("step_large").notNull().default(5),
  grid: real().notNull().default(5),
  ...timestamps,
});

export const layers = sqliteTable(
  tableName("layers"),
  {
  id: text().primaryKey(),
  projectId: text("project_id").notNull(),
  name: text().notNull(),
  position: integer().notNull().default(0),
  thickness: real().notNull(),
  gap: real().notNull().default(0),
  visible: flag("visible", true),
  ...timestamps,
  },
  (t) => [
  index(tableName("layers_project_idx")).on(t.projectId),
  ],
);

export const templateInstances = sqliteTable(
  tableName("template_instances"),
  {
  id: text().primaryKey(),
  projectId: text("project_id").notNull(),
  templateId: text("template_id").notNull(),
  params: text({ mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
  ...timestamps,
  },
  (t) => [
  index(tableName("template_instances_project_idx")).on(t.projectId),
  ],
);

export const objects = sqliteTable(
  tableName("objects"),
  {
  id: text().primaryKey(),
  projectId: text("project_id").notNull(),
  catalogItemId: text("catalog_item_id"),
  name: text().notNull(),
  tags: text({ mode: "json" }).$type<string[]>().notNull().default([]),
  anchorX: real("anchor_x").notNull().default(0.5),
  anchorY: real("anchor_y").notNull().default(0),
  x: real().notNull().default(0),
  y: real().notNull().default(0),
  rotation: real().notNull().default(0),
  scale: real().notNull().default(1),
  mirror: flag("mirror"),
  visible: flag("visible", true),
  locked: flag("locked"),
  origin: text({ mode: "json" }).$type<Herkunft>().notNull(),
  ...timestamps,
  },
  (t) => [
  index(tableName("objects_project_idx")).on(t.projectId),
  ],
);

export const parts = sqliteTable(
  tableName("parts"),
  {
  id: text().primaryKey(),
  projectId: text("project_id").notNull(),
  objectId: text("object_id"),
  layerId: text("layer_id"),
  catalogItemId: text("catalog_item_id").notNull(),
  variantId: text("variant_id").notNull(),
  catalogRevision: integer("catalog_revision").notNull().default(1),
  fassung: text({ mode: "json" }).$type<Fassung>().notNull(),
  name: text().notNull().default(""),
  tags: text({ mode: "json" }).$type<string[]>().notNull().default([]),
  ownThickness: real("own_thickness"),
  depthOffset: real("depth_offset").notNull().default(0),
  anchorX: real("anchor_x").notNull().default(0.5),
  anchorY: real("anchor_y").notNull().default(0),
  x: real().notNull().default(0),
  y: real().notNull().default(0),
  rotation: real().notNull().default(0),
  scaleX: real("scale_x").notNull().default(1),
  scaleY: real("scale_y").notNull().default(1),
  mirror: flag("mirror"),
  pose: text({ mode: "json" }).$type<Pose>().notNull(),
  visible: flag("visible", true),
  locked: flag("locked"),
  templateInstanceId: text("template_instance_id"),
  templateRole: text("template_role"),
  origin: text({ mode: "json" }).$type<Herkunft>().notNull(),
  ...timestamps,
  },
  (t) => [
  index(tableName("parts_project_idx")).on(t.projectId),
  ],
);

export const history = sqliteTable(
  tableName("history"),
  {
  id: text().primaryKey(),
  projectId: text("project_id").notNull(),
  seq: integer().notNull(),
  authorKind: text("author_kind").$type<"user" | "agent" | "template">().notNull(),
  authorName: text("author_name").notNull().default(""),
  brief: text(),
  description: text().notNull(),
  patch: text({ mode: "json" }).$type<HistoryPatches>().notNull(),
  undone: flag("undone"),
  ...timestamps,
  },
  (t) => [
  index(tableName("history_project_idx")).on(t.projectId, t.seq),
  ],
);

/** Every table by its document name (the key used in the document image). */
export const tables = {
  colors,
  materials,
  catalogItems,
  catalogItemTags,
  catalogVariants,
  catalogVariantColors,
  variantSources,
  catalogObjectMembers,
  projects,
  layers,
  templateInstances,
  objects,
  parts,
  history,
} as const;

export type TableName = keyof typeof tables;
