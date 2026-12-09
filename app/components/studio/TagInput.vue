<template>
  <div class="flex flex-col gap-1.5">
    <ShadcnTagsInput :model-value="modelValue" add-on-blur class="h-auto min-h-9" @update:model-value="update">
      <ShadcnTagsInputItem v-for="tag in modelValue" :key="tag" :value="tag">
        <ShadcnTagsInputItemText />
        <ShadcnTagsInputItemDelete />
      </ShadcnTagsInputItem>
      <ShadcnTagsInputInput :placeholder="placeholder ?? $t('catalog.tagsPlaceholder')" />
    </ShadcnTagsInput>
    <div v-if="shown.length > 0" class="flex flex-wrap gap-1" data-testid="tag-suggestions">
      <ShadcnButton v-for="tag in shown" :key="tag" variant="secondary" size="sm" class="h-6 px-2 text-xs" @click="add(tag)">{{ tag }}</ShadcnButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { suggestTags } from "~/lib/catalog/tags";

const props = defineProps<{ modelValue: string[]; placeholder?: string }>();
const emit = defineEmits<{ "update:modelValue": [tags: string[]] }>();
const studio = useStudioStore();

/** The tags in use that are not set yet, most used first (research R9). */
const shown = computed(() => {
  const have = new Set(props.modelValue.map((t) => t.toLowerCase()));
  return suggestTags(studio.doc)
    .map((s) => s.tag)
    .filter((tag) => !have.has(tag.toLowerCase()))
    .slice(0, 8);
});

const update = (tags: unknown) => emit("update:modelValue", (tags as string[]).map((t) => t.trim()).filter(Boolean));
const add = (tag: string) => emit("update:modelValue", [...props.modelValue, tag]);
</script>
