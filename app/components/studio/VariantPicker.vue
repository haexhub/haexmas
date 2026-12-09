<template>
  <ShadcnDialog :open="!!placing.pending.value" @update:open="(open: boolean) => !open && placing.cancel()">
    <ShadcnDialogContent v-if="placing.pending.value" class="max-w-sm">
      <ShadcnDialogHeader>
        <ShadcnDialogTitle>{{ $t("catalog.chooseVariantTitle") }}</ShadcnDialogTitle>
        <ShadcnDialogDescription>{{ $t("catalog.chooseVariantText", { name: itemName }) }}</ShadcnDialogDescription>
      </ShadcnDialogHeader>
      <ul class="flex flex-col gap-1">
        <li v-for="v in placing.pending.value.variants" :key="v.id">
          <ShadcnButton variant="outline" class="w-full justify-start gap-2" :data-variant="v.id" @click="placing.choose(v.id)">
            <!-- The dot is the color of the variant: data of the user, see DESIGN.md section 8. -->
            <span class="size-4 rounded-full border" :style="{ backgroundColor: colorOf(v) }" />
            <span class="truncate">{{ label(v) }}</span>
          </ShadcnButton>
        </li>
      </ul>
    </ShadcnDialogContent>
  </ShadcnDialog>
</template>

<script setup lang="ts">
import type { CatalogVariant } from "~/lib/document/types";

const studio = useStudioStore();
const placing = usePlaceFromCatalog();

const itemName = computed(() => studio.doc.catalogItems[placing.pending.value?.request.itemId ?? ""]?.name ?? "");
const materialOf = (v: CatalogVariant) => studio.doc.materials[v.materialId ?? ""];
const colorRow = (v: CatalogVariant) => studio.doc.colors[v.colorId ?? materialOf(v)?.colorId ?? ""];
const colorOf = (v: CatalogVariant): string => colorRow(v)?.value ?? "transparent";
const label = (v: CatalogVariant): string => [materialOf(v)?.name, colorRow(v)?.name].filter(Boolean).join(" · ");
</script>
