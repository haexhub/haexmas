<template>
  <div class="flex h-screen w-screen flex-col bg-background text-foreground" data-testid="editor-layout">
    <header class="flex h-11 shrink-0 items-center gap-2 border-b px-2">
      <UiButtonBack :label="$t('editor.back')" @click="navigateTo('/')" />
      <h1 class="min-w-0 flex-1 truncate text-sm font-medium">{{ project?.name }}</h1>
      <ProjectSettings v-if="project" :project="project" />
      <template v-if="!wide">
        <ShadcnButton variant="ghost" size="sm" @click="leftOpen = true">{{ $t("editor.left") }}</ShadcnButton>
        <ShadcnButton variant="ghost" size="sm" @click="rightOpen = true">{{ $t("editor.right") }}</ShadcnButton>
      </template>
    </header>

    <ShadcnResizablePanelGroup v-if="wide" direction="horizontal" auto-save-id="haexmas-editor" class="min-h-0 flex-1">
      <ShadcnResizablePanel :default-size="22" :min-size="14" :max-size="40" collapsible class="bg-card">
        <EditorSide :project-id="projectId" />
      </ShadcnResizablePanel>
      <ShadcnResizableHandle with-handle />
      <ShadcnResizablePanel :default-size="56" :min-size="30">
        <slot />
      </ShadcnResizablePanel>
      <ShadcnResizableHandle with-handle />
      <ShadcnResizablePanel :default-size="22" :min-size="12" :max-size="40" collapsible class="bg-card">
        <EditorRight :project-id="projectId" />
      </ShadcnResizablePanel>
    </ShadcnResizablePanelGroup>
    <main v-else class="min-h-0 flex-1"><slot /></main>

    <ShadcnSheet v-model:open="leftOpen">
      <ShadcnSheetContent side="left" class="w-80 p-0">
        <ShadcnSheetHeader class="sr-only"><ShadcnSheetTitle>{{ $t("editor.left") }}</ShadcnSheetTitle></ShadcnSheetHeader>
        <EditorSide :project-id="projectId" />
      </ShadcnSheetContent>
    </ShadcnSheet>
    <ShadcnSheet v-model:open="rightOpen">
      <ShadcnSheetContent side="right" class="w-80 p-0">
        <ShadcnSheetHeader class="sr-only"><ShadcnSheetTitle>{{ $t("editor.right") }}</ShadcnSheetTitle></ShadcnSheetHeader>
        <EditorRight :project-id="projectId" />
      </ShadcnSheetContent>
    </ShadcnSheet>
  </div>
</template>

<script setup lang="ts">
import { useMediaQuery } from "@vueuse/core";

const route = useRoute();
const studio = useStudioStore();
const projectId = computed(() => String(route.params.id ?? ""));
const project = computed(() => studio.doc.projects[projectId.value]);
const wide = useMediaQuery("(min-width: 768px)");
const leftOpen = ref(false);
const rightOpen = ref(false);
</script>
