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

    <section class="flex flex-col gap-2" data-testid="examples">
      <h2 class="text-sm font-semibold">{{ $t("projects.examples") }}</h2>
      <div class="grid gap-2 sm:grid-cols-2">
        <button
          v-for="example in EXAMPLES"
          :key="example.id"
          type="button"
          class="flex flex-col gap-1 rounded-lg border bg-card p-3 text-left hover:bg-hover disabled:opacity-50"
          :disabled="studio.phase !== 'ready'"
          :data-example="example.id"
          @click="createExample(example.id)"
        >
          <span class="text-sm font-medium">{{ text(example.title) }}</span>
          <span class="text-xs text-muted-foreground">{{ text(example.description) }}</span>
        </button>
      </div>
    </section>

    <div v-if="studio.phase === 'starting'" class="flex flex-col gap-2">
      <ShadcnSkeleton v-for="n in 3" :key="n" class="h-14 w-full" />
    </div>
    <p v-else-if="studio.projects.length === 0" class="text-sm text-muted-foreground">{{ $t("projects.empty") }}</p>
    <ul v-else class="flex flex-col gap-2" data-testid="project-list">
      <li v-for="project in studio.projects" :key="project.id" class="flex items-center gap-3 rounded-lg border bg-card p-3">
        <div class="min-w-0 flex-1">
          <div class="truncate text-sm font-medium">{{ project.name }}</div>
          <div class="text-xs text-muted-foreground">
            {{ $t("projects.parts", { n: project.parts }) }} · {{ $t("projects.layers", { n: project.layers }) }} · {{ $t("projects.materials", { n: project.materials }) }}<template v-if="project.updatedAt"> · {{ $t("projects.changed", { date: dateText(project.updatedAt) }) }}</template>
          </div>
        </div>
        <ShadcnButton variant="secondary" size="sm" @click="navigateTo(`/editor/${project.id}`)">{{ $t("projects.open") }}</ShadcnButton>
        <ShadcnAlertDialog>
          <ShadcnAlertDialogTrigger as-child>
            <UiButtonDelete :label="$t('projects.delete')" :data-delete-project="project.id" />
          </ShadcnAlertDialogTrigger>
          <ShadcnAlertDialogContent>
            <ShadcnAlertDialogHeader>
              <ShadcnAlertDialogTitle>{{ $t("projects.deleteTitle", { name: project.name }) }}</ShadcnAlertDialogTitle>
              <ShadcnAlertDialogDescription>{{ $t("projects.deleteText") }}</ShadcnAlertDialogDescription>
            </ShadcnAlertDialogHeader>
            <ShadcnAlertDialogFooter>
              <ShadcnAlertDialogCancel>{{ $t("common.cancel") }}</ShadcnAlertDialogCancel>
              <ShadcnAlertDialogAction @click="remove(project.id)">{{ $t("projects.delete") }}</ShadcnAlertDialogAction>
            </ShadcnAlertDialogFooter>
          </ShadcnAlertDialogContent>
        </ShadcnAlertDialog>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { EXAMPLES } from "~/lib/examples";

const studio = useStudioStore();
const { t, locale } = useI18n();
const name = ref("");

const dateText = (iso: string): string => new Intl.DateTimeFormat(locale.value, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

const text = (value: { de: string; en: string }): string => (locale.value === "de" ? value.de : value.en);

async function createExample(id: string): Promise<void> {
  const example = EXAMPLES.find((e) => e.id === id)!;
  const out = await studio.run([{ command: "project.create_example", args: { example: id, name: text(example.title) } }]).catch(() => undefined);
  if (out) await navigateTo(`/editor/${out.results[0]!.ids[0]}`);
}

/** Asked once, here: a project takes its history with it (DESIGN.md, destructive action). */
async function remove(id: string): Promise<void> {
  await studio.run([{ command: "project.delete", args: { project: id } }], id).catch(() => undefined);
  await studio.refreshProjects();
}

async function create(): Promise<void> {
  const out = await studio.run([{ command: "project.create", args: { name: name.value.trim() || t("projects.untitled") } }]);
  await navigateTo(`/editor/${out.results[0]!.ids[0]}`);
}
</script>
