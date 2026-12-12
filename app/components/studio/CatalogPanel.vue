<template>
  <div :class="variant === 'page' ? 'flex min-h-min flex-col gap-2 p-2' : 'flex h-full min-h-0 flex-col gap-2 p-2'" data-testid="catalog-panel">
    <UiInput v-model="catalog.query" :label="$t('catalog.search')" clearable />
    <TagInput v-model="catalog.tags" :placeholder="$t('catalog.filterTags')" :create="false" />
    <div :class="variant === 'page' ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-1 gap-2'">
      <UiSelect v-model="materialModel" :options="materialOptions" :label="$t('catalog.material')" />
      <UiSelect v-model="colorModel" :options="colorOptions" :label="$t('catalog.color')" />
      <UiSelect v-model="originModel" :options="originOptions" :label="$t('catalog.origin')" />
    </div>

    <ShadcnScrollArea :class="variant === 'page' ? 'flex-1' : 'min-h-0 flex-1'">
      <div v-if="studio.phase !== 'ready'" class="grid grid-cols-2 gap-2">
        <ShadcnSkeleton v-for="n in 4" :key="n" class="h-28 w-full" />
      </div>
      <p v-else-if="catalog.total === 0" class="p-2 text-sm text-muted-foreground">{{ $t("catalog.empty") }}</p>
      <p v-else-if="catalog.result.items.length === 0" class="p-2 text-sm text-muted-foreground">
        {{ $t("catalog.noMatch") }}
        <ShadcnButton variant="link" size="sm" class="h-auto p-0" @click="catalog.reset()">{{ $t("catalog.resetFilters") }}</ShadcnButton>
      </p>
      <ul v-else :class="variant === 'page' ? 'grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-2' : 'grid grid-cols-2 gap-2'" data-testid="catalog-tiles">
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
            <img v-if="imageOf(item.id)" :src="imageOf(item.id)!" :alt="item.name" class="size-full object-contain" draggable="false">
            <div v-else class="size-full bg-current" :style="tileStyle(item.id)" role="img" :aria-label="item.name" />
          </div>
          <div class="truncate text-sm font-medium">{{ item.name }}</div>
          <div class="truncate text-xs text-muted-foreground tabular-nums">{{ $t("catalog.size", { w: round(item.dimensions.width), h: round(item.dimensions.height) }) }}</div>
          <div class="flex min-h-4 items-center gap-1 overflow-hidden" data-testid="tile-colors">
            <ColorDot v-for="c in shown(colorsOf(item), MAX_COLORS)" :key="`${c.value}|${c.texture ?? ''}`" :value="c.value" :texture="c.texture" size="sm" />
            <ShadcnBadge v-if="colorsOf(item).length > MAX_COLORS" variant="secondary" class="bg-muted px-1.5 py-0 text-[10px] text-muted-foreground" :title="restNames(colorsOf(item), MAX_COLORS)">
              +{{ colorsOf(item).length - MAX_COLORS }}
            </ShadcnBadge>
          </div>
          <div class="flex min-h-4 items-center gap-1 overflow-hidden" data-testid="tile-tags">
            <ShadcnBadge v-for="tag in item.tags.slice(0, MAX_TAGS)" :key="tag" variant="secondary" class="min-w-0 bg-muted px-1.5 py-0 text-[10px] text-muted-foreground">
              <span class="truncate">{{ tag }}</span>
            </ShadcnBadge>
            <ShadcnBadge v-if="item.tags.length > MAX_TAGS" variant="secondary" class="shrink-0 bg-muted px-1.5 py-0 text-[10px] text-muted-foreground" :title="item.tags.slice(MAX_TAGS).join(', ')">
              +{{ item.tags.length - MAX_TAGS }}
            </ShadcnBadge>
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
import { tileImage } from "~/lib/catalog/tileImage";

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
/** The part in the color and texture of its first variant; without one (an object) the silhouette below. */
const imageOf = (id: string) => tileImage(studio.doc, id);
const tileStyle = (id: string) => {
  const mask = previewMask(studio.doc.catalogItems[id]?.preview ?? "");
  return { maskImage: mask, WebkitMaskImage: mask, maskRepeat: "no-repeat", maskPosition: "center", maskSize: "contain", WebkitMaskSize: "contain" };
};
/** How many colors and tags a tile shows before the rest becomes a "+N" badge. */
const MAX_COLORS = 5;
const MAX_TAGS = 2;
type TileColor = { value: string; name: string; texture: string | null };
/** Every color of an item once, by value and texture, in the order of its variants. */
const colorsOf = (item: ItemView): TileColor[] => {
  const seen = new Map<string, TileColor>();
  for (const v of item.variants) for (const c of v.colors) if (!seen.has(`${c.value}|${c.texture ?? ""}`)) seen.set(`${c.value}|${c.texture ?? ""}`, { value: c.value, name: c.name, texture: c.texture });
  return [...seen.values()];
};
const shown = (colors: TileColor[], max: number): TileColor[] => colors.slice(0, max);
const restNames = (colors: TileColor[], from: number): string => colors.slice(from).map((c) => c.name).join(", ");

function onDragStart(id: string, event: DragEvent): void {
  event.dataTransfer?.setData("application/x-haexmas-item", id);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = "copy";
}

function onClick(id: string): void {
  catalog.selectedId = id;
  emit("select", id);
}
</script>
