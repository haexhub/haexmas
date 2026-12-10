CREATE TABLE `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_variant_colors` (
	`id` text PRIMARY KEY NOT NULL,
	`variant_id` text NOT NULL,
	`color_id` text NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()),
	`updated_at` integer DEFAULT (unixepoch())
);
--> statement-breakpoint
CREATE INDEX `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_variant_colors_variant_idx` ON `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_variant_colors` (`variant_id`);--> statement-breakpoint
CREATE INDEX `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_variant_colors_color_idx` ON `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_variant_colors` (`color_id`);--> statement-breakpoint
ALTER TABLE `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_object_members` ADD `color_id` text;--> statement-breakpoint
ALTER TABLE `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__colors` ADD `texture` text;--> statement-breakpoint
-- Every variant that has a color keeps it: it becomes the first entry of its color list.
INSERT INTO `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_variant_colors` (`id`, `variant_id`, `color_id`, `position`) SELECT `id` || ':' || `color_id`, `id`, `color_id`, 0 FROM `92a2b0bc7256194b3c61d28e8c69a81bdfbf54a0c7835c6a9bc502465c48b6a5__haex-mas__catalog_variants` WHERE `color_id` IS NOT NULL;
