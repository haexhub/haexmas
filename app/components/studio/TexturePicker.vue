<template>
  <fieldset class="flex min-w-0 flex-col gap-2" data-testid="texture-picker">
    <legend class="mb-2 text-xs font-semibold text-muted-foreground">{{ $t("colors.texture") }}</legend>
    <ShadcnRadioGroup :model-value="selected" class="grid grid-cols-3 gap-2 sm:grid-cols-6" @update:model-value="pick">
      <UiRadioGroupTile
        v-for="option in options"
        :key="option.value"
        :value="option.value"
        :data-texture="option.value"
        class="flex min-w-0 flex-col items-stretch gap-1 rounded-md border p-1 text-xs data-[state=checked]:border-primary data-[state=checked]:bg-hover"
      >
        <!-- The sample shows the texture on the color it would be used with (DESIGN.md section 8). -->
        <span class="block h-10 rounded-sm border" :style="swatchStyle(color, option.texture)" aria-hidden="true" />
        <span class="truncate text-center">{{ option.label }}</span>
      </UiRadioGroupTile>
    </ShadcnRadioGroup>
  </fieldset>
</template>

<script setup lang="ts">
import { swatchStyle } from "~/lib/render/swatchStyle";
import { textureKeys, textureOf } from "~/lib/render/textures";

/** "No texture" is a choice of its own; a radio group has no empty value. */
const NONE = "__none";

const props = defineProps<{
  /** Key of the texture, or none. */
  modelValue: string | null | undefined;
  /** The color the samples are drawn on. */
  color: string | null | undefined;
}>();
const emit = defineEmits<{ "update:modelValue": [key: string | null] }>();

const { t } = useI18n();

/** A key this version does not know is kept and shown by its key until the user picks another (FR-015). */
const unknown = computed(() => (props.modelValue && !textureOf(props.modelValue) ? props.modelValue : null));
const selected = computed(() => props.modelValue || NONE);
const options = computed(() => [
  { value: NONE, texture: null, label: t("textures.none") },
  ...textureKeys.map((key) => ({ value: key, texture: key, label: t(`textures.${key}`) })),
  ...(unknown.value ? [{ value: unknown.value, texture: null, label: t("textures.unknown", { key: unknown.value }) }] : []),
]);

function pick(value: unknown): void {
  if (typeof value !== "string") return;
  const next = value === NONE ? null : value;
  if (next !== (props.modelValue || null)) emit("update:modelValue", next);
}
</script>
