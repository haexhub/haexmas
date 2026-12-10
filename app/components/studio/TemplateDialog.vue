<template>
  <ShadcnDialog :open="open" @update:open="(v: boolean) => !v && emit('close')">
    <ShadcnDialogContent class="max-w-md" data-testid="template-dialog">
      <ShadcnDialogHeader>
        <ShadcnDialogTitle>{{ $t("templates.title") }}</ShadcnDialogTitle>
        <ShadcnDialogDescription>{{ description }}</ShadcnDialogDescription>
      </ShadcnDialogHeader>
      <ShadcnScrollArea class="max-h-[60vh]">
        <div class="flex flex-col gap-3 pr-3">
          <UiSelect v-if="choices.length > 1" v-model="templateId" :options="choices" :label="$t('templates.template')" />
          <TemplateParamsForm v-if="template" :template="template" :model-value="params" @commit="(name: string, value: number | string) => (params = { ...params, [name]: value })" />
          <section class="flex flex-col gap-1">
            <h3 class="text-xs font-semibold text-muted-foreground">{{ $t("templates.layers") }}</h3>
            <p v-if="layers.length === 0" class="text-xs text-muted-foreground">{{ $t("templates.noLayers") }}</p>
            <label v-for="layer in layers" :key="layer.id" class="flex items-center gap-2 text-sm">
              <input v-model="chosen" type="checkbox" :value="layer.id" :data-layer="layer.id" />
              {{ layer.name }}
            </label>
            <p v-if="layers.length > 0" class="text-xs text-muted-foreground">{{ $t("templates.layersHint") }}</p>
          </section>
          <UiSelect v-model="material" :options="materialOptions" :label="$t('catalog.material')" />
        </div>
      </ShadcnScrollArea>
      <ShadcnDialogFooter>
        <ShadcnButton variant="ghost" @click="emit('close')">{{ $t("common.cancel") }}</ShadcnButton>
        <ShadcnButton :disabled="busy || chosen.length === 0 || !material" data-testid="template-create" @click="create">{{ $t("templates.create") }}</ShadcnButton>
      </ShadcnDialogFooter>
    </ShadcnDialogContent>
  </ShadcnDialog>
</template>

<script setup lang="ts">
import "~/lib/templates/schwibbogen";
import { listTemplates, type TemplateParams } from "~/lib/templates/template";

/** The material the command itself takes when none is named. */
const DEFAULT_MATERIAL = "default-material-sperrholz";
const props = defineProps<{ open: boolean; projectId: string }>();
const emit = defineEmits<{ close: [] }>();
const studio = useStudioStore();
const { locale } = useI18n();

const templates = listTemplates();
const choices = templates.map((tpl) => ({ value: tpl.id, label: tpl.name[locale.value === "de" ? "de" : "en"] }));
const templateId = ref(templates[0]?.id ?? "");
const template = computed(() => templates.find((tpl) => tpl.id === templateId.value));
const description = computed(() => template.value?.description[locale.value === "de" ? "de" : "en"] ?? "");
const defaults = (): TemplateParams => Object.fromEntries((template.value?.params ?? []).map((p) => [p.name, p.default]));
const params = ref<TemplateParams>(defaults());
watch(templateId, () => (params.value = defaults()));

const layers = computed(() =>
  Object.values(studio.doc.layers)
    .filter((l) => l.projectId === props.projectId)
    .sort((a, b) => a.position - b.position),
);
const chosen = ref<string[]>([]);
const materialOptions = computed(() =>
  Object.values(studio.doc.materials)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((m) => ({ value: m.id, label: m.name })),
);
const material = ref("");
const busy = ref(false);

// Every time the dialog opens it starts from the defaults, with every layer chosen and the first material.
watch(
  () => props.open,
  (open) => {
    if (!open) return;
    params.value = defaults();
    chosen.value = layers.value.map((l) => l.id);
    material.value = studio.doc.materials[DEFAULT_MATERIAL] ? DEFAULT_MATERIAL : (materialOptions.value[0]?.value ?? "");
  },
  { immediate: true },
);

async function create(): Promise<void> {
  if (!template.value) return;
  busy.value = true;
  try {
    // Layers go back to front, as the template wants them.
    const ordered = layers.value.filter((l) => chosen.value.includes(l.id)).map((l) => l.id);
    const out = await studio.run(
      [{ command: "template.instantiate", args: { project: props.projectId, template: template.value.id, params: params.value, layers: ordered, material: material.value } }],
      props.projectId,
    );
    studio.select(out.results[0]!.ids.slice(1));
    emit("close");
  } catch {
    // The reason is a toast already; the dialog stays open.
  } finally {
    busy.value = false;
  }
}
</script>
