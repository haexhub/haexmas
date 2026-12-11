<template>
  <section class="flex flex-col gap-4" data-testid="variant-editor">
    <div class="flex items-center">
      <h2 class="flex-1 text-sm font-semibold">{{ $t("variants.title") }}</h2>
      <ShadcnButton variant="secondary" size="sm" @click="add">{{ $t("variants.add") }}</ShadcnButton>
    </div>
    <p v-if="variants.length === 0" class="text-sm text-muted-foreground">{{ $t("variants.none") }}</p>
    <template v-else>
      <template v-if="variants.length > 1">
        <VariantFilters v-model="filter" :variants="variants" />
        <p class="flex items-center gap-2 text-xs text-muted-foreground tabular-nums" data-testid="variant-count">
          {{ $t("variants.count", { shown: shown.length, total: variants.length }) }}
          <ShadcnButton v-if="filtering" variant="link" size="sm" class="h-auto p-0" @click="filter = noFilter()">{{ $t("variants.resetFilters") }}</ShadcnButton>
        </p>
      </template>
      <p v-if="shown.length === 0" class="text-sm text-muted-foreground" data-testid="variant-no-match">{{ $t("variants.noMatch") }}</p>
      <template v-else>
        <UiSelect v-if="variants.length > 1" v-model="choice" :options="options" :label="$t('variants.select')" data-testid="variant-select" />
        <VariantRow v-if="current" :key="current.id" :variant="current" :index="variants.indexOf(current)" />
      </template>
    </template>
  </section>
</template>

<script setup lang="ts">
import { filterVariants, isFiltering, noFilter } from "~/lib/catalog/variantFilter";
import { variantOptionLabel } from "~/lib/catalog/variantLabel";

const props = defineProps<{ itemId: string }>();
const { t } = useI18n();
const studio = useStudioStore();

const variants = computed(() =>
  Object.values(studio.doc.catalogVariants)
    .filter((v) => v.itemId === props.itemId)
    .sort((a, b) => a.position - b.position),
);

// What is shown is a view on the variants; nothing of it is saved.
const filter = ref(noFilter());
const filtering = computed(() => isFiltering(filter.value));
const shown = computed(() => filterVariants(studio.doc, variants.value, filter.value));
const selectedId = ref<string | null>(null);
watch(
  () => props.itemId,
  () => {
    filter.value = noFilter();
    selectedId.value = null;
  },
);

/** The chosen variant, or the first that fits when the chosen one is filtered out or deleted. */
const current = computed(() => shown.value.find((v) => v.id === selectedId.value) ?? shown.value[0]);
const choice = computed({
  get: () => current.value?.id ?? "",
  set: (id: string) => (selectedId.value = id),
});
const options = computed(() =>
  shown.value.map((v) => ({
    value: v.id,
    label: variantOptionLabel(studio.doc, v, variants.value.indexOf(v), v.sizeMode === "fixed" ? t("variants.sizeFixed") : t("variants.sizeFree")),
  })),
);

/** A new variant starts from the first material there is; the user changes it right after. It is shown at once, whatever the filters. */
async function add(): Promise<void> {
  const material = Object.values(studio.doc.materials).sort((a, b) => a.name.localeCompare(b.name))[0];
  const out = await studio.run([{ command: "variant.create", args: { item: props.itemId, ...(material ? { material: material.id } : {}) } }]).catch(() => undefined);
  const id = out?.results[0]?.ids[0];
  if (!id) return;
  filter.value = noFilter();
  selectedId.value = id;
}
</script>
