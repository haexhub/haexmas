<template>
  <div class="grid grid-cols-2 gap-x-3 gap-y-4 lg:grid-cols-4" data-testid="variant-filters">
    <UiSelect :model-value="model.material ?? ALL" :options="withAll(choices.materials.map((m) => ({ value: m.id, label: m.name })))" :label="$t('catalog.material')" @update:model-value="(v) => set({ material: unall(v) })" />
    <UiSelect :model-value="model.color ?? ALL" :options="withAll(choices.colors.map((c) => ({ value: c.id, label: c.name })))" :label="$t('catalog.color')" @update:model-value="(v) => set({ color: unall(v) })" />
    <UiSelect :model-value="model.size ?? ALL" :options="withAll(sizeOptions)" :label="$t('variants.sizes')" @update:model-value="(v) => set({ size: unall(v) as VariantFilter['size'] })" />
    <UiSelect :model-value="model.shop ?? ALL" :options="withAll(choices.shops.map((s) => ({ value: s, label: s })))" :label="$t('variants.shop')" @update:model-value="(v) => set({ shop: unall(v) })" />
  </div>
</template>

<script setup lang="ts">
import { filterChoices, type VariantFilter } from "~/lib/catalog/variantFilter";
import type { CatalogVariant } from "~/lib/document/types";

const props = defineProps<{ variants: readonly CatalogVariant[] }>();
const model = defineModel<VariantFilter>({ required: true });

const { t } = useI18n();
const studio = useStudioStore();

/** A select has no empty value: "all" stands for no limit. */
const ALL = "__all";
const withAll = (options: { value: string; label: string }[]) => [{ value: ALL, label: t("catalog.all") }, ...options];
const unall = (value: string | null | undefined): string | null => (!value || value === ALL ? null : value);

const choices = computed(() => filterChoices(studio.doc, props.variants));
const sizeOptions = computed(() => [
  { value: "free", label: t("variants.sizeFree") },
  { value: "fixed", label: t("variants.sizeFixed") },
]);

const set = (change: Partial<VariantFilter>) => (model.value = { ...model.value, ...change });
</script>
