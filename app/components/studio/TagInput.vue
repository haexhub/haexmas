<template>
  <div class="flex flex-wrap items-center gap-1.5" data-testid="tag-input">
    <ShadcnBadge v-for="tag in modelValue" :key="tag" variant="secondary" class="gap-1 bg-muted py-0.5 pr-0.5 pl-2 text-foreground" :data-tag-chip="tag">
      <span class="truncate">{{ tag }}</span>
      <UiButtonIcon :label="$t('catalog.tagRemove', { tag })" :icon="X" size="icon-sm" class="size-5" @click="remove(tag)" />
    </ShadcnBadge>
    <ShadcnPopover v-model:open="open">
      <ShadcnPopoverTrigger as-child>
        <ShadcnButton variant="ghost" size="sm" class="gap-1.5" data-testid="tag-add">
          <Plus class="size-4" aria-hidden="true" />
          {{ placeholder ?? $t("catalog.tagsPlaceholder") }}
        </ShadcnButton>
      </ShadcnPopoverTrigger>
      <ShadcnPopoverContent class="flex w-64 flex-col gap-2 p-2" align="start">
        <UiInput v-model="search" :label="create ? $t('catalog.tagSearchCreate') : $t('catalog.tagSearch')" autofocus @keydown.enter.prevent="pickFirst" />
        <ul class="flex max-h-56 flex-col gap-0.5 overflow-y-auto" data-testid="tag-options">
          <li v-for="s in matches" :key="s.key">
            <ShadcnButton variant="ghost" size="sm" class="w-full justify-start gap-2" :data-tag-option="s.tag" @click="add(s.tag)">
              <span class="flex-1 truncate text-left">{{ s.tag }}</span>
              <span class="text-xs text-muted-foreground tabular-nums">{{ s.count }}</span>
            </ShadcnButton>
          </li>
          <li v-if="newTag">
            <ShadcnButton variant="ghost" size="sm" class="w-full justify-start gap-2" data-testid="tag-create" @click="add(newTag)">
              <Plus class="size-4" aria-hidden="true" />
              <span class="truncate">{{ $t("catalog.tagCreate", { tag: newTag }) }}</span>
            </ShadcnButton>
          </li>
          <li v-if="matches.length === 0 && !newTag" class="px-2 py-1.5 text-sm text-muted-foreground">{{ $t("catalog.tagsNone") }}</li>
        </ul>
      </ShadcnPopoverContent>
    </ShadcnPopover>
  </div>
</template>

<script setup lang="ts">
import { Plus, X } from "@lucide/vue";
import { suggestTags, tagKey } from "~/lib/catalog/tags";

const props = withDefaults(defineProps<{ modelValue: string[]; placeholder?: string; /** Offer a typed tag that does not exist yet. A filter has no use for it. */ create?: boolean }>(), { placeholder: undefined, create: true });
const emit = defineEmits<{ "update:modelValue": [tags: string[]] }>();
const studio = useStudioStore();

const open = ref(false);
const search = ref("");
watch(open, (v) => v || (search.value = ""));

const have = computed(() => new Set(props.modelValue.map(tagKey)));
/** The tags in use that are not set yet, most used first. The list can be long; it scrolls and the search narrows it. */
const available = computed(() => suggestTags(studio.doc).filter((s) => !have.value.has(s.key)));
/** The tags the search narrows the list to. */
const matches = computed(() => {
  const key = tagKey(search.value);
  return key === "" ? available.value : available.value.filter((s) => s.key.includes(key));
});
/** What was typed, when it is a new tag: not set yet and not among the tags in use. */
const newTag = computed(() => {
  const typed = search.value.trim();
  if (!props.create || typed === "") return "";
  const key = tagKey(typed);
  return have.value.has(key) || suggestTags(studio.doc).some((s) => s.key === key) ? "" : typed;
});

/** Enter takes the tag that matches exactly, else the new one, else the first in the list. */
function pickFirst(): void {
  const key = tagKey(search.value);
  const pick = matches.value.find((s) => s.key === key)?.tag ?? (newTag.value || matches.value[0]?.tag);
  if (pick) add(pick);
}

function add(tag: string): void {
  search.value = "";
  if (!have.value.has(tagKey(tag))) emit("update:modelValue", [...props.modelValue, tag]);
}
const remove = (tag: string) => emit("update:modelValue", props.modelValue.filter((t) => t !== tag));
</script>
