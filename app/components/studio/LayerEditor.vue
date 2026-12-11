<template>
  <ShadcnPopover>
    <ShadcnPopoverTrigger as-child>
      <UiButtonIcon :label="$t('layers.edit')" :icon="Settings2" size="icon-sm" @click.stop />
    </ShadcnPopoverTrigger>
    <ShadcnPopoverContent class="flex w-72 flex-col gap-2" data-testid="layer-editor" @click.stop>
      <UiInput :model-value="layer.name" :label="$t('builder.name')" @change="(e: Event) => rename((e.target as HTMLInputElement).value)" />
      <div class="grid grid-cols-2 gap-x-3 gap-y-4">
        <NumberInput :model-value="layer.thickness" :label="$t('property.thickness')" :min="0" exclusive-min @commit="(n: number) => update({ thickness: n })" />
        <NumberInput :model-value="layer.gap" :label="$t('layers.gap')" :min="0" @commit="(n: number) => update({ gap: n })" />
      </div>
      <div class="flex flex-col gap-4 border-t pt-2">
        <UiSelect v-if="partCount > 0" v-model="target" :options="targets" :label="$t('layers.partsGoTo', { n: partCount })" />
        <p v-if="partCount > 0 && otherLayers.length === 0" class="text-xs text-muted-foreground">{{ $t("layers.lastLayer") }}</p>
        <ShadcnButton variant="ghost" size="sm" class="self-start" :disabled="partCount > 0 && (target === '' || otherLayers.length === 0 && target !== DELETE)" @click="remove">{{ $t("layers.delete") }}</ShadcnButton>
      </div>
    </ShadcnPopoverContent>
  </ShadcnPopover>
</template>

<script setup lang="ts">
import { Settings2 } from "@lucide/vue";
import type { Layer } from "~/lib/document/types";

const props = defineProps<{ layer: Layer; projectId: string }>();
const { t } = useI18n();
const studio = useStudioStore();
const DELETE = "__delete";

const partCount = computed(() => Object.values(studio.doc.parts).filter((p) => p.layerId === props.layer.id).length);
const otherLayers = computed(() => Object.values(studio.doc.layers).filter((l) => l.projectId === props.projectId && l.id !== props.layer.id).sort((a, b) => a.position - b.position));
const targets = computed(() => [...otherLayers.value.map((l) => ({ value: l.id, label: t("layers.moveTo", { name: l.name }) })), { value: DELETE, label: t("layers.deleteParts") }]);
const target = ref(otherLayers.value[0]?.id ?? DELETE);
watch(otherLayers, (layers) => {
  if (target.value !== DELETE && !layers.some((l) => l.id === target.value)) target.value = layers[0]?.id ?? DELETE;
});

const run = (commands: Parameters<typeof studio.run>[0]) => studio.run(commands, props.projectId).catch(() => undefined);
const update = (args: Record<string, unknown>) => run([{ command: "layer.update", args: { id: props.layer.id, ...args } }]);
const rename = (name: string) => (name.trim() !== "" && name.trim() !== props.layer.name ? update({ name: name.trim() }) : undefined);
const remove = () =>
  run([{ command: "layer.delete", args: { id: props.layer.id, ...(partCount.value > 0 ? (target.value === DELETE ? { deleteParts: true } : { moveToLayer: target.value }) : {}) } }]);
</script>
