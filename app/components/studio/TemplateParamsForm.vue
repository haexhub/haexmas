<template>
  <div class="flex flex-col gap-4" data-testid="template-params">
    <div v-for="p in template.params" :key="p.name" class="flex flex-col gap-0.5" :data-param="p.name">
      <UiSelect
        v-if="p.enum"
        :model-value="String(modelValue[p.name])"
        :options="p.enum.map((value) => ({ value, label: value }))"
        :label="p.name"
        @update:model-value="(v) => v && emit('commit', p.name, v)"
      />
      <NumberInput v-else-if="p.type === 'number'" :model-value="Number(modelValue[p.name])" :label="p.name" :min="p.min" :max="p.max" @commit="(n: number) => emit('commit', p.name, n)" />
      <UiInput v-else :model-value="String(modelValue[p.name])" :label="p.name" @change="(e: Event) => emit('commit', p.name, (e.target as HTMLInputElement).value)" />
      <p class="px-1 text-xs text-muted-foreground">{{ hint(p) }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Template, TemplateParam, TemplateParams } from "~/lib/templates/template";

/**
 * The parameters of a template as a form, made from the description of the template itself (FR-006): a number with its
 * range, a choice for a list of values, else text. It only reports a change; what is done with it is up to the user of the form.
 */
defineProps<{ template: Template; modelValue: TemplateParams }>();
const emit = defineEmits<{ commit: [name: string, value: number | string] }>();
const { locale, t } = useI18n();

function hint(p: TemplateParam): string {
  const text = p.description[locale.value === "de" ? "de" : "en"];
  return p.min !== undefined || p.max !== undefined ? `${text} (${t("templates.range", { min: p.min ?? "–", max: p.max ?? "–" })})` : text;
}
</script>
