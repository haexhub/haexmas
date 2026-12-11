<template>
  <div class="h-full min-h-0 overflow-y-auto md:grid md:grid-cols-[minmax(20rem,2fr)_minmax(0,3fr)] md:grid-rows-[minmax(0,1fr)] md:overflow-hidden" data-testid="catalog-page">
    <div class="flex min-h-0 min-w-0 flex-col border-r md:overflow-y-auto">
      <div class="flex flex-wrap items-center gap-2 px-2 pt-2">
        <ShadcnButton size="sm" :disabled="studio.phase !== 'ready'" @click="builderOpen = true">{{ $t("builder.open") }}</ShadcnButton>
        <ShadcnButton size="sm" variant="secondary" :disabled="studio.phase !== 'ready'" data-testid="open-materials" @click="materialsOpen = true">{{ $t("materials.open") }}</ShadcnButton>
        <ShadcnButton size="sm" variant="secondary" :disabled="studio.phase !== 'ready'" data-testid="open-composer" @click="composerOpen = true">{{ $t("composer.open") }}</ShadcnButton>
        <ShadcnButton size="sm" variant="secondary" :disabled="studio.phase !== 'ready'" data-testid="open-tags" @click="tagsOpen = true">{{ $t("tags.open") }}</ShadcnButton>
        <p class="w-full text-xs text-muted-foreground">{{ $t("builder.dropHint") }}</p>
      </div>
      <CatalogPanel variant="page" class="flex-1" />
    </div>
    <ShadcnScrollArea class="min-h-0 border-t md:border-t-0">
      <CatalogItemDetails v-if="catalog.selectedId && catalog.selected" :item-id="catalog.selectedId" @deleted="catalog.selectedId = null" />
      <p v-else class="p-6 text-sm text-muted-foreground">{{ $t("catalog.pickOne") }}</p>
    </ShadcnScrollArea>

    <div v-if="dragging" class="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-background/80 text-lg font-medium" data-testid="drop-overlay">
      {{ $t("builder.dropNow") }}
    </div>
    <ObjectComposer :open="composerOpen" :start="catalog.selectedId" @close="composerOpen = false" @created="(id: string) => (catalog.selectedId = id)" />
    <TagManager :open="tagsOpen" @close="tagsOpen = false" />
    <MaterialManager :open="materialsOpen" @close="materialsOpen = false" />
    <ShapeBuilder :open="builderOpen || pending !== null" :svg="pending" @close="closeBuilder" @created="(id: string) => (catalog.selectedId = id)" />
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: "catalog" });
const studio = useStudioStore();
const catalog = useCatalogStore();
const builderOpen = ref(false);
const materialsOpen = ref(false);
const tagsOpen = ref(false);
const composerOpen = ref(false);
const { pending, dragging, clear } = useSvgDrop();

function closeBuilder(): void {
  builderOpen.value = false;
  clear();
}
</script>
