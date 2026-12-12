<template>
  <div class="relative flex flex-col overflow-hidden rounded-lg border bg-card transition-colors hover:border-primary" :class="disabled && 'opacity-50'">
    <ShadcnButton
      variant="ghost"
      class="h-auto flex-col items-stretch justify-start gap-0 rounded-none p-0 text-left font-normal whitespace-normal hover:bg-transparent hover:text-foreground"
      :disabled="disabled"
      @click="emit('open')"
    >
      <ProjectThumbnail :source="source" :alt="title" />
      <div class="flex min-w-0 flex-col gap-0.5 p-3">
        <div class="truncate text-sm font-medium">{{ title }}</div>
        <div class="line-clamp-2 text-xs text-muted-foreground">{{ text }}</div>
      </div>
    </ShadcnButton>
    <div class="absolute top-2 right-2"><slot name="actions" /></div>
  </div>
</template>

<script setup lang="ts">
import type { ThumbnailSource } from "~/composables/useThumbnail";

/** A project or an example as a tile: its picture above, its name and a line of text below. */
withDefaults(defineProps<{ source: ThumbnailSource; title: string; text: string; disabled?: boolean }>(), { disabled: false });
const emit = defineEmits<{ open: [] }>();
</script>
