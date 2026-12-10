<template>
  <ShadcnTooltipProvider :delay-duration="400">
    <div class="flex items-center gap-1 rounded-lg border bg-card p-1" data-testid="studio-toolbar">
      <ShadcnToggleGroup type="single" variant="outline" size="sm" :model-value="tool" @update:model-value="(v: unknown) => (v === 'select' || v === 'pan') && (tool = v)">
        <ShadcnTooltip v-for="tl in tools" :key="tl.id">
          <ShadcnTooltipTrigger as-child>
            <ShadcnToggleGroupItem :value="tl.id" :aria-label="$t(`editor.tools.${tl.id}`)"><component :is="tl.icon" /></ShadcnToggleGroupItem>
          </ShadcnTooltipTrigger>
          <ShadcnTooltipContent>{{ $t(`editor.tools.${tl.id}`) }} ({{ tl.key }})</ShadcnTooltipContent>
        </ShadcnTooltip>
      </ShadcnToggleGroup>

      <ShadcnTooltip>
        <ShadcnTooltipTrigger as-child>
          <ShadcnToggle v-model="snap" size="sm" variant="outline" :aria-label="$t('editor.snap')" data-testid="snap-toggle"><Magnet /></ShadcnToggle>
        </ShadcnTooltipTrigger>
        <ShadcnTooltipContent>{{ $t("editor.snapHint") }}</ShadcnTooltipContent>
      </ShadcnTooltip>

      <ShadcnPopover>
        <ShadcnPopoverTrigger as-child>
          <UiButtonIcon :label="$t('editor.gridSettings')" :icon="Grid3x3" size="icon-sm" />
        </ShadcnPopoverTrigger>
        <ShadcnPopoverContent class="flex w-64 flex-col gap-2">
          <UiInput v-for="f in fields" :key="f.key" :model-value="String(project?.[f.key] ?? '')" :label="$t(`editor.${f.key}`)" inputmode="decimal" :error="errors[f.key]" @change="(e: Event) => save(f.key, (e.target as HTMLInputElement).value)" />
        </ShadcnPopoverContent>
      </ShadcnPopover>
    </div>
  </ShadcnTooltipProvider>
</template>

<script setup lang="ts">
import { Grid3x3, Hand, Magnet, MousePointer2 } from "@lucide/vue";

const props = defineProps<{ projectId?: string }>();
const { t } = useI18n();
const studio = useStudioStore();
const { tool, snap } = useEditorPrefs();
const route = useRoute();

const tools = [
  { id: "select", icon: MousePointer2, key: "V" },
  { id: "pan", icon: Hand, key: t("editor.space") },
] as const;
const fields = [{ key: "grid" }, { key: "stepSmall" }, { key: "stepLarge" }] as const;
type Field = (typeof fields)[number]["key"];

const id = computed(() => props.projectId ?? String(route.params.id ?? ""));
const project = computed(() => studio.doc.projects[id.value]);
const errors = reactive<Partial<Record<Field, string>>>({});

async function save(key: Field, text: string): Promise<void> {
  const value = Number(text.trim().replace(",", "."));
  if (!(value > 0)) {
    errors[key] = t("variants.badNumber");
    return;
  }
  errors[key] = undefined;
  if (value === project.value?.[key]) return;
  await studio.run([{ command: "project.set_settings", args: { project: id.value, [key]: value } }], id.value).catch(() => undefined);
}
</script>
