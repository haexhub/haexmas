<template>
  <ShadcnTabs v-model="tab" class="flex h-full min-h-0 flex-col" data-testid="editor-right">
    <ShadcnTabsList class="m-2 grid grid-cols-3">
      <ShadcnTabsTrigger value="properties">{{ $t("editor.properties") }}</ShadcnTabsTrigger>
      <ShadcnTabsTrigger value="checks">{{ $t("editor.checks") }}</ShadcnTabsTrigger>
      <ShadcnTabsTrigger value="history">{{ $t("history.title") }}</ShadcnTabsTrigger>
    </ShadcnTabsList>
    <ShadcnTabsContent value="properties" class="min-h-0 flex-1"><PropertyPanel :project-id="projectId" /></ShadcnTabsContent>
    <ShadcnTabsContent value="checks" class="min-h-0 flex-1"><p class="p-4 text-sm text-muted-foreground">{{ $t("editor.checksSoon") }}</p></ShadcnTabsContent>
    <ShadcnTabsContent value="history" class="min-h-0 flex-1"><HistoryPanel :project-id="projectId" /></ShadcnTabsContent>
  </ShadcnTabs>
  <ReplacePartDialog :open="actions.replaceTarget.value !== null" @close="actions.replaceTarget.value = null" @pick="(itemId: string, variantId: string) => actions.replaceTarget.value && actions.replaceWith(actions.replaceTarget.value, itemId, variantId)" />
</template>

<script setup lang="ts">
const props = defineProps<{ projectId: string }>();
const actions = usePartActions(toRef(props, "projectId"));
const tab = ref("properties");
</script>
