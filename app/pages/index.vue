<template>
  <div class="mx-auto flex max-w-3xl flex-col gap-4 p-6">
    <div class="flex items-center gap-2">
      <h1 class="flex-1 text-lg font-semibold">{{ $t("projects.title") }}</h1>
      <ShadcnButton variant="outline" @click="navigateTo('/catalog')">{{ $t("projects.catalog") }}</ShadcnButton>
    </div>

    <ShadcnAlert v-if="studio.phase === 'failed'" variant="warning">
      <ShadcnAlertDescription>{{ $t("app.failed", { reason: studio.failure ?? "" }) }}</ShadcnAlertDescription>
    </ShadcnAlert>

    <form class="flex items-end gap-2" @submit.prevent="create">
      <UiInput v-model="name" :label="$t('projects.name')" class="flex-1" />
      <ShadcnButton type="submit" :disabled="studio.phase !== 'ready'">{{ $t("projects.create") }}</ShadcnButton>
    </form>

    <div v-if="studio.phase === 'starting'" class="flex flex-col gap-2">
      <ShadcnSkeleton v-for="n in 3" :key="n" class="h-14 w-full" />
    </div>
    <p v-else-if="studio.projects.length === 0" class="text-sm text-muted-foreground">{{ $t("projects.empty") }}</p>
    <ul v-else class="flex flex-col gap-2" data-testid="project-list">
      <li v-for="project in studio.projects" :key="project.id" class="flex items-center gap-3 rounded-lg border bg-card p-3">
        <div class="min-w-0 flex-1">
          <div class="truncate text-sm font-medium">{{ project.name }}</div>
          <div class="text-xs text-muted-foreground">{{ $t("projects.parts", { n: project.parts }) }} · {{ $t("projects.layers", { n: project.layers }) }}</div>
        </div>
        <ShadcnButton variant="secondary" size="sm" @click="navigateTo(`/editor/${project.id}`)">{{ $t("projects.open") }}</ShadcnButton>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
const studio = useStudioStore();
const { t } = useI18n();
const name = ref("");

async function create(): Promise<void> {
  const out = await studio.run([{ command: "project.create", args: { name: name.value.trim() || t("projects.untitled") } }]);
  await navigateTo(`/editor/${out.results[0]!.ids[0]}`);
}
</script>
