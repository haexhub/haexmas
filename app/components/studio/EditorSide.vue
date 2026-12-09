<template>
  <div class="flex h-full min-h-0 flex-col">
    <ShadcnTabs v-model="tab" class="flex min-h-0 flex-1 flex-col">
      <ShadcnTabsList class="m-2 grid grid-cols-2">
        <ShadcnTabsTrigger value="parts">{{ $t("parts.parts") }}</ShadcnTabsTrigger>
        <ShadcnTabsTrigger value="catalog">{{ $t("projects.catalog") }}</ShadcnTabsTrigger>
      </ShadcnTabsList>
      <ShadcnTabsContent value="parts" class="min-h-0 flex-1">
        <PartList :project-id="projectId" />
      </ShadcnTabsContent>
      <ShadcnTabsContent value="catalog" class="min-h-0 flex-1">
        <CatalogPanel variant="compact" @place="(itemId: string) => placing.place(projectId, itemId)" />
      </ShadcnTabsContent>
    </ShadcnTabs>
  </div>
</template>

<script setup lang="ts">
defineProps<{ projectId: string }>();
const tab = ref("parts");
const placing = usePlaceFromCatalog();
</script>
