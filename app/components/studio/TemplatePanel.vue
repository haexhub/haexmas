<template>
  <section v-if="instance && template" class="flex flex-col gap-2" data-testid="template-panel">
    <h3 class="text-xs font-semibold text-muted-foreground">{{ $t("templates.panel", { name: template.name[locale === "de" ? "de" : "en"] }) }}</h3>
    <TemplateParamsForm :template="template" :model-value="instance.params as TemplateParams" @commit="(name: string, value: number | string) => run([{ command: 'template.set_params', args: { instance: instance!.id, params: { [name]: value } } }])" />
    <p class="text-xs text-muted-foreground">{{ $t("templates.linked", { n: linked }) }}</p>
    <div class="flex flex-col items-start gap-1">
      <ShadcnButton v-if="part.templateInstanceId" variant="ghost" size="sm" data-testid="template-detach-part" @click="run([{ command: 'template.detach', args: { parts: [part.id] } }])">
        {{ $t("templates.detachPart") }}
      </ShadcnButton>
      <ShadcnButton variant="ghost" size="sm" data-testid="template-detach" @click="run([{ command: 'template.detach', args: { instance: instance.id } }])">{{ $t("templates.detach") }}</ShadcnButton>
      <ShadcnAlertDialog>
        <ShadcnAlertDialogTrigger as-child>
          <ShadcnButton variant="ghost" size="sm" data-testid="template-remove">{{ $t("templates.remove") }}</ShadcnButton>
        </ShadcnAlertDialogTrigger>
        <ShadcnAlertDialogContent>
          <ShadcnAlertDialogHeader>
            <ShadcnAlertDialogTitle>{{ $t("templates.removeTitle") }}</ShadcnAlertDialogTitle>
            <ShadcnAlertDialogDescription>{{ $t("templates.removeText", { n: linked }) }}</ShadcnAlertDialogDescription>
          </ShadcnAlertDialogHeader>
          <ShadcnAlertDialogFooter>
            <ShadcnAlertDialogCancel>{{ $t("common.cancel") }}</ShadcnAlertDialogCancel>
            <ShadcnAlertDialogAction @click="run([{ command: 'template.remove', args: { instance: instance.id } }])">{{ $t("templates.remove") }}</ShadcnAlertDialogAction>
          </ShadcnAlertDialogFooter>
        </ShadcnAlertDialogContent>
      </ShadcnAlertDialog>
    </div>
  </section>
</template>

<script setup lang="ts">
import "~/lib/templates/schwibbogen";
import { getTemplate, type TemplateParams } from "~/lib/templates/template";
import type { Part } from "~/lib/document/types";

/** The template a part follows: change its parameters (the linked parts follow), let it go, or remove it with its parts (FR-017). */
const props = defineProps<{ part: Part }>();
const studio = useStudioStore();
const { locale } = useI18n();

const instance = computed(() => (props.part.templateInstanceId ? studio.doc.templateInstances[props.part.templateInstanceId] : undefined));
const template = computed(() => (instance.value ? getTemplate(instance.value.templateId) : undefined));
const linked = computed(() => Object.values(studio.doc.parts).filter((p) => p.templateInstanceId === instance.value?.id).length);

const run = (commands: Parameters<typeof studio.run>[0]) => studio.run(commands, props.part.projectId).catch(() => undefined);
</script>
