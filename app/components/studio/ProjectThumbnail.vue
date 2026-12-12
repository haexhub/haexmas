<template>
  <div ref="target" class="flex aspect-[4/3] items-center justify-center overflow-hidden bg-muted" data-testid="thumbnail">
    <ShadcnSkeleton v-if="url === undefined" class="size-full rounded-none" />
    <!-- An image, not markup: the drawing carries the colors of the user's materials (DESIGN.md section 8). -->
    <img v-else-if="url !== ''" :src="url" :alt="alt" class="size-full object-contain p-4" draggable="false">
    <Shapes v-else class="size-8 text-muted-foreground" :aria-label="alt" />
  </div>
</template>

<script setup lang="ts">
import { Shapes } from "@lucide/vue";
import type { ThumbnailSource } from "~/composables/useThumbnail";

const props = defineProps<{ source: ThumbnailSource; alt: string }>();
const { url, target } = useThumbnail(() => props.source);
</script>
