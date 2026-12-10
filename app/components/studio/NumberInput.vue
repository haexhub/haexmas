<template>
  <UiInput
    :model-value="draft"
    :label="label"
    inputmode="decimal"
    :error="error"
    @update:model-value="(v: string | number | null | undefined) => (draft = String(v ?? ''))"
    @keydown.enter.prevent="commit"
    @keydown.esc.stop.prevent="discard"
    @blur="commit"
  />
</template>

<script setup lang="ts">
/**
 * A number the user types: it takes effect on Enter or when the field is left, as one command; Esc puts the old value back;
 * a wrong input is shown at the field and nothing is sent (FR-052).
 */
const props = defineProps<{ modelValue: number; label: string; min?: number; max?: number; exclusiveMin?: boolean; decimals?: number }>();
const emit = defineEmits<{ commit: [value: number] }>();
const { t } = useI18n();

const format = (n: number): string => String(Math.round(n * 10 ** (props.decimals ?? 2)) / 10 ** (props.decimals ?? 2));
const draft = ref(format(props.modelValue));
const error = ref<string | undefined>();
watch(() => props.modelValue, (n) => ((draft.value = format(n)), (error.value = undefined)));

function commit(): void {
  const value = Number(draft.value.trim().replace(",", "."));
  const tooSmall = props.min !== undefined && (props.exclusiveMin ? value <= props.min : value < props.min);
  if (draft.value.trim() === "" || !Number.isFinite(value) || tooSmall || (props.max !== undefined && value > props.max)) {
    error.value =
      props.max !== undefined && Number.isFinite(value) && draft.value.trim() !== ""
        ? t("property.range", { min: props.min ?? "–", max: props.max })
        : props.exclusiveMin && props.min === 0
          ? t("variants.badNumber")
          : t("property.badNumber");
    return;
  }
  error.value = undefined;
  if (Math.abs(value - props.modelValue) > 1e-9) emit("commit", value);
}

function discard(): void {
  draft.value = format(props.modelValue);
  error.value = undefined;
}
</script>
