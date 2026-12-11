<template>
  <div class="h-full min-h-0 overflow-y-auto" data-testid="catalog-page">
    <div class="flex flex-wrap items-center gap-2 px-2 pt-2">
      <ShadcnButton size="sm" :disabled="studio.phase !== 'ready'" @click="builderOpen = true">{{ $t("builder.open") }}</ShadcnButton>
      <ShadcnButton size="sm" variant="secondary" :disabled="studio.phase !== 'ready'" data-testid="open-materials" @click="materialsOpen = true">{{ $t("materials.open") }}</ShadcnButton>
      <ShadcnButton size="sm" variant="secondary" :disabled="studio.phase !== 'ready'" data-testid="open-composer" @click="composerOpen = true">{{ $t("composer.open") }}</ShadcnButton>
      <ShadcnButton size="sm" variant="secondary" :disabled="studio.phase !== 'ready'" data-testid="open-tags" @click="tagsOpen = true">{{ $t("tags.open") }}</ShadcnButton>
      <p class="w-full text-xs text-muted-foreground">{{ $t("builder.dropHint") }}</p>
    </div>
    <CatalogPanel variant="page" @select="open" />

    <div v-if="dragging" class="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-background/80 text-lg font-medium" data-testid="drop-overlay">
      {{ $t("builder.dropNow") }}
    </div>
    <ObjectComposer :open="composerOpen" :start="catalog.selectedId" @close="composerOpen = false" @created="open" />
    <TagManager :open="tagsOpen" @close="tagsOpen = false" />
    <MaterialManager :open="materialsOpen" @close="materialsOpen = false" />
    <ShapeBuilder :open="builderOpen || pending !== null" :svg="pending" @close="closeBuilder" @created="open" />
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

/** The overview shows only the tiles; a part opens on its own page. */
const open = (id: string) => navigateTo(`/catalog/${id}`);

function closeBuilder(): void {
  builderOpen.value = false;
  clear();
}
</script>
