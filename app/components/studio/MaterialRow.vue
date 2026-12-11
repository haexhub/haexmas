<template>
  <div class="flex flex-col gap-4 rounded-lg border bg-card p-3" :data-material-row="material.id">
    <div class="flex items-start gap-3">
      <UiInput :model-value="material.name" :label="$t('materials.name')" class="flex-1" @change="(e: Event) => change({ name: (e.target as HTMLInputElement).value })" />
      <ColorSwatch :model-value="material.colorId" :label="$t('catalog.color')" class="mt-5" @update:model-value="(id: string | null) => id && change({ color: id })" />
      <UiButtonDelete :label="$t('materials.delete')" class="mt-5" @click="remove" />
    </div>
    <div class="grid grid-cols-2 gap-x-3 gap-y-4">
      <UiInput :model-value="material.kind" :label="$t('materials.kind')" list="material-kinds" @change="(e: Event) => change({ kind: (e.target as HTMLInputElement).value })" />
      <NumberInput :model-value="material.defaultThickness" :label="$t('materials.thickness')" :min="0" exclusive-min @commit="(n: number) => change({ defaultThickness: n })" />
      <UiInput v-model="sheet" :label="$t('materials.sheet')" :error="sheetError" :placeholder="$t('materials.sheetNone')" @blur="applySheet" @keydown.enter.prevent="applySheet" />
      <UiInput v-model="web" :label="$t('materials.minWeb')" :error="webError" :placeholder="$t('materials.minWebProject')" inputmode="decimal" @blur="applyWeb" @keydown.enter.prevent="applyWeb" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { formatSizes, parseMm, parseSizes } from "~/lib/catalog/sizeText";
import type { Material } from "~/lib/document/types";

const props = defineProps<{ material: Material }>();
const { t } = useI18n();
const studio = useStudioStore();

const sheetText = () => (props.material.sheetWidth !== null && props.material.sheetHeight !== null ? formatSizes([[props.material.sheetWidth, props.material.sheetHeight]]) : "");
const webText = () => (props.material.minWeb === null ? "" : String(props.material.minWeb));
const sheet = ref(sheetText());
const web = ref(webText());
const sheetError = ref<string | undefined>();
const webError = ref<string | undefined>();
watch(() => [props.material.sheetWidth, props.material.sheetHeight], () => ((sheet.value = sheetText()), (sheetError.value = undefined)));
watch(() => props.material.minWeb, () => ((web.value = webText()), (webError.value = undefined)));

const change = (args: Record<string, unknown>) => studio.run([{ command: "material.update", args: { id: props.material.id, ...args } }]).catch(() => undefined);

/** An empty field removes the sheet format; "600 × 300" sets it. */
function applySheet(): void {
  if (sheet.value.trim() === sheetText()) return;
  if (sheet.value.trim() === "") return void change({ clearSheet: true });
  const { sizes, bad } = parseSizes(sheet.value);
  if (bad !== undefined || sizes.length !== 1) {
    sheetError.value = t("variants.badSize", { text: bad ?? sheet.value.trim() });
    return;
  }
  sheetError.value = undefined;
  void change({ sheet: { width: sizes[0]![0], height: sizes[0]![1] } });
}

/** An empty field means the minimum of the project. */
function applyWeb(): void {
  const value = parseMm(web.value);
  if (value === "bad") {
    webError.value = t("variants.badNumber");
    return;
  }
  webError.value = undefined;
  if (value === props.material.minWeb) return;
  void change(value === null ? { clearMinWeb: true } : { minWeb: value });
}

// No question asked: a material in use is refused with the variants that use it, and undo catches the rest.
const remove = () => studio.run([{ command: "material.delete", args: { id: props.material.id } }]).catch(() => undefined);
</script>
