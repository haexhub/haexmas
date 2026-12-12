<template>
  <div class="flex h-screen w-screen flex-col bg-background text-foreground" data-testid="catalog-layout">
    <header class="flex h-11 shrink-0 items-center gap-2 border-b px-2">
      <UiButtonBack :label="$t('editor.back')" @click="navigateTo(route.params.id ? '/catalog' : '/')" />
      <h1 class="min-w-0 flex-1 truncate text-sm font-medium">{{ $t("catalog.title") }}</h1>
      <slot name="actions" />
    </header>
    <main class="mx-auto min-h-0 w-full max-w-[90rem] flex-1"><slot /></main>
  </div>
</template>

<script setup lang="ts">
const route = useRoute();
</script>
