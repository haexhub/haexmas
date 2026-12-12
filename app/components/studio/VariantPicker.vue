<template>
  <ShadcnDialog :open="!!placing.pending.value" @update:open="(open: boolean) => !open && placing.cancel()">
    <ShadcnDialogContent v-if="placing.pending.value" class="max-w-sm">
      <ShadcnDialogHeader>
        <ShadcnDialogTitle>{{ $t("catalog.chooseVariantTitle") }}</ShadcnDialogTitle>
        <ShadcnDialogDescription>{{ $t("catalog.chooseVariantText", { name: itemName }) }}</ShadcnDialogDescription>
      </ShadcnDialogHeader>
      <ul class="flex flex-col gap-1">
        <li v-for="c in placing.pending.value.choices" :key="`${c.variant.id}:${c.color?.id ?? ''}`">
          <ShadcnButton variant="outline" class="w-full justify-start gap-2" :data-variant="c.variant.id" :data-color="c.color?.id" @click="placing.choose(c.variant.id, c.color?.id ?? null)">
            <ColorDot :value="c.color?.value" :texture="c.color?.texture" />
            <span class="truncate">{{ label(c) }}</span>
          </ShadcnButton>
        </li>
      </ul>
    </ShadcnDialogContent>
  </ShadcnDialog>
</template>

<script setup lang="ts">
import type { PlaceChoice } from "~/lib/studio/placeFromCatalog";

const studio = useStudioStore();
const placing = usePlaceFromCatalog();

const itemName = computed(() => studio.doc.catalogItems[placing.pending.value?.request.itemId ?? ""]?.name ?? "");
const label = (c: PlaceChoice): string => [studio.doc.materials[c.variant.materialId ?? ""]?.name, c.color?.name].filter(Boolean).join(" · ");
</script>
