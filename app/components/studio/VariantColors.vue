<template>
  <div class="flex flex-wrap items-center gap-1.5" :data-variant-colors="variant.id">
    <ShadcnBadge v-for="c in colors" :key="c.id" variant="secondary" class="gap-1.5 bg-muted py-0.5 pr-0.5 pl-2 text-foreground" :data-color-chip="c.id">
      <ColorDot :value="c.value" size="sm" />
      <span class="truncate">{{ c.name }}</span>
      <UiButtonIcon :label="$t('variants.removeColor', { name: c.name })" :icon="X" size="icon-sm" class="size-5" @click="remove(c.id)" />
    </ShadcnBadge>
    <span v-if="colors.length === 0" class="text-xs text-muted-foreground">{{ $t("variants.colorOfMaterial") }}</span>
    <ColorSwatch :model-value="null" :label="$t('variants.addColor')" :placeholder="$t('variants.addColor')" @update:model-value="add" />
  </div>
</template>

<script setup lang="ts">
import { X } from "@lucide/vue";
import { ownVariantColors } from "~/lib/catalog/variantColors";
import type { CatalogVariant } from "~/lib/document/types";

const props = defineProps<{ variant: CatalogVariant }>();
const studio = useStudioStore();

const colors = computed(() => ownVariantColors(studio.doc, props.variant));

/** The store shows a rejection (an object still holds the color) as a toast with the reason. */
const run = (command: "variant.add_color" | "variant.remove_color", color: string) =>
  studio.run([{ command, args: { id: props.variant.id, color } }]).catch(() => undefined);
const add = (id: string | null) => id && run("variant.add_color", id);
const remove = (id: string) => run("variant.remove_color", id);
</script>
