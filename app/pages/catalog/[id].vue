<template>
  <ShadcnScrollArea class="h-full" data-testid="catalog-detail-page">
    <div class="mx-auto max-w-3xl">
      <div v-if="studio.phase !== 'ready'" class="flex flex-col gap-3 p-6"><ShadcnSkeleton class="h-8 w-48" /><ShadcnSkeleton class="h-64 w-full" /></div>
      <p v-else-if="!studio.doc.catalogItems[id]" class="p-6 text-sm text-muted-foreground">{{ $t("catalog.notFound") }}</p>
      <CatalogItemDetails v-else :item-id="id" @deleted="navigateTo('/catalog')" />
    </div>
  </ShadcnScrollArea>
</template>

<script setup lang="ts">
definePageMeta({ layout: "catalog" });
const route = useRoute();
const studio = useStudioStore();
const catalog = useCatalogStore();
const id = computed(() => String(route.params.id));
/** The overview marks the part you came from. */
watch(id, (v) => (catalog.selectedId = v), { immediate: true });
</script>
