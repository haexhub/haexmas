<template>
  <div class="flex h-full min-h-0 flex-col gap-2 p-2" data-testid="catalog-panel">
    <UiInput v-model="catalog.query" :label="$t('catalog.search')" clearable />
    <TagInput v-model="catalog.tags" :placeholder="$t('catalog.filterTags')" />
    <div :class="variant === 'page' ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-1 gap-2'">
      <UiSelect v-model="materialModel" :options="materialOptions" :label="$t('catalog.material')" />
      <UiSelect v-model="colorModel" :options="colorOptions" :label="$t('catalog.color')" />
      <UiSelect v-model="originModel" :options="originOptions" :label="$t('catalog.origin')" />
    </div>

    <ShadcnScrollArea class="min-h-0 flex-1">
      <div v-if="studio.phase !== 'ready'" class="grid grid-cols-2 gap-2">
        <ShadcnSkeleton v-for="n in 4" :key="n" class="h-28 w-full" />
      </div>
      <p v-else-if="catalog.total === 0" class="p-2 text-sm text-muted-foreground">{{ $t("catalog.empty") }}</p>
      <p v-else-if="catalog.result.items.length === 0" class="p-2 text-sm text-muted-foreground">
        {{ $t("catalog.noMatch") }}
        <ShadcnButton variant="link" size="sm" class="h-auto p-0" @click="catalog.reset()">{{ $t("catalog.resetFilters") }}</ShadcnButton>
      </p>
      <ul v-else :class="variant === 'page' ? 'grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-2' : 'grid grid-cols-2 gap-2'" data-testid="catalog-tiles">
        <li
          v-for="item in catalog.result.items"
          :key="item.id"
          class="group relative flex cursor-grab flex-col gap-1 rounded-lg border bg-card p-2"
          :class="catalog.selectedId === item.id && 'border-primary'"
          draggable="true"
          :data-item="item.id"
          @dragstart="onDragStart(item.id, $event)"
          @click="onClick(item.id)"
        >
          <div class="flex h-20 items-center justify-center text-foreground">
            <div class="size-full bg-current" :style="tileStyle(item.id)" role="img" :aria-label="item.name" />
          </div>
          <div class="truncate text-sm font-medium">{{ item.name }}</div>
          <div class="truncate text-xs text-muted-foreground tabular-nums">{{ $t("catalog.size", { w: round(item.dimensions.width), h: round(item.dimensions.height) }) }}</div>
          <div class="flex min-h-4 flex-wrap items-center gap-1">
            <!-- The dots are colors of the user's variants: data, see DESIGN.md section 8. -->
            <span v-for="(c, i) in colorsOf(item)" :key="i" class="size-3 rounded-full border" :style="{ backgroundColor: c }" />
            <ShadcnBadge v-for="tag in item.tags.slice(0, 2)" :key="tag" variant="secondary" class="bg-muted px-1.5 py-0 text-[10px] text-muted-foreground">{{ tag }}</ShadcnBadge>
          </div>
          <UiButtonIcon
            v-if="variant === 'compact'"
            :label="$t('catalog.place')"
            :icon="Plus"
            size="icon-sm"
            class="absolute top-1 right-1 bg-card/80"
            @click.stop="emit('place', item.id)"
          />
        </li>
      </ul>
    </ShadcnScrollArea>
  </div>
</template>

<script setup lang="ts">
import { Plus } from "@lucide/vue";
import type { ItemView } from "~/lib/catalog/search";
import { previewMask } from "~/lib/catalog/previewUrl";

withDefaults(defineProps<{ variant?: "page" | "compact" }>(), { variant: "compact" });
const emit = defineEmits<{ select: [itemId: string]; place: [itemId: string] }>();

const { t } = useI18n();
const studio = useStudioStore();
const catalog = useCatalogStore();

const ALL = "__all";
const withAll = (options: { value: string; label: string }[]) => [{ value: ALL, label: t("catalog.all") }, ...options];
const materialOptions = computed(() => withAll(Object.values(studio.doc.materials).map((m) => ({ value: m.id, label: m.name })).sort((a, b) => a.label.localeCompare(b.label))));
const colorOptions = computed(() => withAll(Object.values(studio.doc.colors).map((c) => ({ value: c.id, label: c.name })).sort((a, b) => a.label.localeCompare(b.label))));
const originOptions = computed(() => withAll((["hand", "import", "template", "agent"] as const).map((o) => ({ value: o, label: t(`catalog.origins.${o}`) }))));

const bridge = <T extends string>(source: Ref<T | null>) =>
  computed<string>({
    get: () => source.value ?? ALL,
    set: (value) => (source.value = value === ALL ? null : (value as T)),
  });
const materialModel = bridge(toRef(catalog, "material"));
const colorModel = bridge(toRef(catalog, "color"));
const originModel = bridge(toRef(catalog, "origin"));

const round = (n: number): number => Math.round(n * 10) / 10;
const tileStyle = (id: string) => {
  const mask = previewMask(studio.doc.catalogItems[id]?.preview ?? "");
  return { maskImage: mask, WebkitMaskImage: mask, maskRepeat: "no-repeat", maskPosition: "center", maskSize: "contain", WebkitMaskSize: "contain" };
};
const colorsOf = (item: ItemView): string[] =>
  [...new Set(item.variants.map((v) => v.color?.value).filter((v): v is string => !!v))].slice(0, 5);

function onDragStart(id: string, event: DragEvent): void {
  event.dataTransfer?.setData("application/x-haexmas-item", id);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = "copy";
}

function onClick(id: string): void {
  catalog.selectedId = id;
  emit("select", id);
}
</script>
