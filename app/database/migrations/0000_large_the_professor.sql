CREATE TABLE `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_item_tags` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`tag` text NOT NULL,
	`tag_key` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()),
	`updated_at` integer DEFAULT (unixepoch())
);
--> statement-breakpoint
CREATE INDEX `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_item_tags_item_idx` ON `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_item_tags` (`item_id`);--> statement-breakpoint
CREATE INDEX `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_item_tags_key_idx` ON `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_item_tags` (`tag_key`);--> statement-breakpoint
CREATE TABLE `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_items` (
	`id` text PRIMARY KEY NOT NULL,
	`item_kind` text NOT NULL,
	`name` text NOT NULL,
	`part_kind` text DEFAULT 'plate' NOT NULL,
	`contour` text,
	`width` real DEFAULT 0 NOT NULL,
	`height` real DEFAULT 0 NOT NULL,
	`preview` text DEFAULT '' NOT NULL,
	`origin_kind` text NOT NULL,
	`origin_source` text,
	`origin_author` text,
	`origin_license` text,
	`origin_agent` text,
	`origin_brief` text,
	`template_key` text,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()),
	`updated_at` integer DEFAULT (unixepoch())
);
--> statement-breakpoint
CREATE INDEX `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_items_name_idx` ON `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_items` (`name`);--> statement-breakpoint
CREATE TABLE `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_object_members` (
	`id` text PRIMARY KEY NOT NULL,
	`object_id` text NOT NULL,
	`item_id` text NOT NULL,
	`variant_id` text NOT NULL,
	`dx` real DEFAULT 0 NOT NULL,
	`dy` real DEFAULT 0 NOT NULL,
	`rotation` real DEFAULT 0 NOT NULL,
	`scale_x` real DEFAULT 1 NOT NULL,
	`scale_y` real DEFAULT 1 NOT NULL,
	`mirror` integer DEFAULT false NOT NULL,
	`layer_offset` integer DEFAULT 0 NOT NULL,
	`depth_offset` real DEFAULT 0 NOT NULL,
	`own_thickness` real,
	`created_at` integer DEFAULT (unixepoch()),
	`updated_at` integer DEFAULT (unixepoch())
);
--> statement-breakpoint
CREATE INDEX `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_object_members_object_idx` ON `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_object_members` (`object_id`);--> statement-breakpoint
CREATE TABLE `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_variants` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`material_id` text,
	`color_id` text,
	`size_mode` text DEFAULT 'free' NOT NULL,
	`size_min_w` real,
	`size_min_h` real,
	`size_max_w` real,
	`size_max_h` real,
	`sizes` text DEFAULT '[]' NOT NULL,
	`created_at` integer DEFAULT (unixepoch()),
	`updated_at` integer DEFAULT (unixepoch())
);
--> statement-breakpoint
CREATE INDEX `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_variants_item_idx` ON `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_variants` (`item_id`);--> statement-breakpoint
CREATE TABLE `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__colors` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`value` text NOT NULL,
	`transparency` text DEFAULT 'opaque' NOT NULL,
	`created_at` integer DEFAULT (unixepoch()),
	`updated_at` integer DEFAULT (unixepoch())
);
--> statement-breakpoint
CREATE TABLE `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__history` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`seq` integer NOT NULL,
	`author_kind` text NOT NULL,
	`author_name` text DEFAULT '' NOT NULL,
	`brief` text,
	`description` text NOT NULL,
	`patch` text NOT NULL,
	`undone` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch()),
	`updated_at` integer DEFAULT (unixepoch())
);
--> statement-breakpoint
CREATE INDEX `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__history_project_idx` ON `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__history` (`project_id`,`seq`);--> statement-breakpoint
CREATE TABLE `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__layers` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`name` text NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`thickness` real NOT NULL,
	`gap` real DEFAULT 0 NOT NULL,
	`visible` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (unixepoch()),
	`updated_at` integer DEFAULT (unixepoch())
);
--> statement-breakpoint
CREATE INDEX `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__layers_project_idx` ON `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__layers` (`project_id`);--> statement-breakpoint
CREATE TABLE `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__materials` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`color_id` text NOT NULL,
	`default_thickness` real NOT NULL,
	`sheet_width` real,
	`sheet_height` real,
	`min_web` real,
	`created_at` integer DEFAULT (unixepoch()),
	`updated_at` integer DEFAULT (unixepoch())
);
--> statement-breakpoint
CREATE TABLE `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__objects` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`catalog_item_id` text,
	`name` text NOT NULL,
	`tags` text DEFAULT '[]' NOT NULL,
	`anchor_x` real DEFAULT 0.5 NOT NULL,
	`anchor_y` real DEFAULT 0 NOT NULL,
	`x` real DEFAULT 0 NOT NULL,
	`y` real DEFAULT 0 NOT NULL,
	`rotation` real DEFAULT 0 NOT NULL,
	`scale` real DEFAULT 1 NOT NULL,
	`mirror` integer DEFAULT false NOT NULL,
	`visible` integer DEFAULT true NOT NULL,
	`locked` integer DEFAULT false NOT NULL,
	`origin` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()),
	`updated_at` integer DEFAULT (unixepoch())
);
--> statement-breakpoint
CREATE INDEX `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__objects_project_idx` ON `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__objects` (`project_id`);--> statement-breakpoint
CREATE TABLE `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__parts` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`object_id` text,
	`layer_id` text,
	`catalog_item_id` text NOT NULL,
	`variant_id` text NOT NULL,
	`catalog_revision` integer DEFAULT 1 NOT NULL,
	`fassung` text NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`tags` text DEFAULT '[]' NOT NULL,
	`own_thickness` real,
	`depth_offset` real DEFAULT 0 NOT NULL,
	`anchor_x` real DEFAULT 0.5 NOT NULL,
	`anchor_y` real DEFAULT 0 NOT NULL,
	`x` real DEFAULT 0 NOT NULL,
	`y` real DEFAULT 0 NOT NULL,
	`rotation` real DEFAULT 0 NOT NULL,
	`scale_x` real DEFAULT 1 NOT NULL,
	`scale_y` real DEFAULT 1 NOT NULL,
	`mirror` integer DEFAULT false NOT NULL,
	`pose` text NOT NULL,
	`visible` integer DEFAULT true NOT NULL,
	`locked` integer DEFAULT false NOT NULL,
	`template_instance_id` text,
	`template_role` text,
	`origin` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()),
	`updated_at` integer DEFAULT (unixepoch())
);
--> statement-breakpoint
CREATE INDEX `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__parts_project_idx` ON `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__parts` (`project_id`);--> statement-breakpoint
CREATE TABLE `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__projects` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`bounds_w` real,
	`bounds_h` real,
	`min_web` real DEFAULT 1.5 NOT NULL,
	`step_small` real DEFAULT 0.5 NOT NULL,
	`step_large` real DEFAULT 5 NOT NULL,
	`grid` real DEFAULT 5 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()),
	`updated_at` integer DEFAULT (unixepoch())
);
--> statement-breakpoint
CREATE TABLE `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__template_instances` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`template_id` text NOT NULL,
	`params` text DEFAULT '{}' NOT NULL,
	`created_at` integer DEFAULT (unixepoch()),
	`updated_at` integer DEFAULT (unixepoch())
);
--> statement-breakpoint
CREATE INDEX `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__template_instances_project_idx` ON `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__template_instances` (`project_id`);--> statement-breakpoint
CREATE TABLE `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__variant_sources` (
	`id` text PRIMARY KEY NOT NULL,
	`variant_id` text NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`name` text,
	`url` text,
	`order_no` text,
	`note` text,
	`price_minor` integer,
	`currency` text,
	`created_at` integer DEFAULT (unixepoch()),
	`updated_at` integer DEFAULT (unixepoch())
);
--> statement-breakpoint
CREATE INDEX `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__variant_sources_variant_idx` ON `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__variant_sources` (`variant_id`);