<template>
  <div class="mx-auto flex max-w-4xl flex-col gap-4 p-6">
    <div class="flex items-center gap-2">
      <h1 class="flex-1 text-lg font-semibold">{{ $t("projects.title") }}</h1>
      <ShadcnButton variant="outline" @click="navigateTo('/catalog')">{{ $t("projects.catalog") }}</ShadcnButton>
    </div>

    <ShadcnAlert v-if="studio.phase === 'failed'" variant="warning">{{ $t("app.failed", { reason: studio.failure ?? "" }) }}</ShadcnAlert>

    <form class="flex items-end gap-2" @submit.prevent="create">
      <UiInput v-model="name" :label="$t('projects.name')" class="flex-1" />
      <ShadcnButton type="submit" :disabled="studio.phase !== 'ready'">{{ $t("projects.create") }}</ShadcnButton>
    </form>

    <section class="flex flex-col gap-2" data-testid="examples">
      <h2 class="text-sm font-semibold">{{ $t("projects.examples") }}</h2>
      <div class="grid gap-3 sm:grid-cols-2">
        <ProjectCard
          v-for="example in EXAMPLES"
          :key="example.id"
          :source="{ kind: 'example', id: example.id }"
          :title="text(example.title)"
          :text="text(example.description)"
          :disabled="studio.phase !== 'ready'"
          :data-example="example.id"
          @open="createExample(example.id)"
        />
      </div>
    </section>

    <section class="flex flex-col gap-2">
      <h2 class="text-sm font-semibold">{{ $t("projects.yours") }}</h2>
      <div v-if="studio.phase === 'starting'" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <ShadcnSkeleton v-for="n in 3" :key="n" class="aspect-[4/3] w-full" />
      </div>
      <p v-else-if="studio.projects.length === 0" class="text-sm text-muted-foreground">{{ $t("projects.empty") }}</p>
      <ul v-else class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="project-list">
        <li v-for="project in studio.projects" :key="project.id">
          <ProjectCard
            :source="{ kind: 'project', id: project.id, version: studio.thumbnailVersion(project.id, project.updatedAt) }"
            :title="project.name"
            :text="summary(project)"
            @open="navigateTo(`/editor/${project.id}`)"
          >
            <template #actions>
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
            </template>
          </ProjectCard>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { ProjectSummary } from "~/lib/document/projectList";
import { EXAMPLES } from "~/lib/examples";

const studio = useStudioStore();
const { t, locale } = useI18n();
const name = ref("");

const dateText = (iso: string): string => new Intl.DateTimeFormat(locale.value, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

const summary = (project: ProjectSummary): string =>
  [t("projects.parts", { n: project.parts }), t("projects.layers", { n: project.layers }), t("projects.materials", { n: project.materials })].join(" · ") +
  (project.updatedAt ? ` · ${t("projects.changed", { date: dateText(project.updatedAt) })}` : "");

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
