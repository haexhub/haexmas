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
      <ShadcnPopoverContent class="w-64 p-0" align="start">
        <ShadcnCommand>
          <ShadcnCommandInput :placeholder="create ? $t('catalog.tagSearchCreate') : $t('catalog.tagSearch')" @input="(e: Event) => (search = (e.target as HTMLInputElement).value)" />
          <ShadcnCommandList class="max-h-56">
            <ShadcnCommandEmpty>{{ $t("catalog.tagsNone") }}</ShadcnCommandEmpty>
            <ShadcnCommandGroup>
              <ShadcnCommandItem v-for="s in available" :key="s.key" :value="s.tag" @select="add(s.tag)">
                <span class="flex-1 truncate">{{ s.tag }}</span>
                <span class="text-xs text-muted-foreground tabular-nums">{{ s.count }}</span>
              </ShadcnCommandItem>
              <!-- Keyed by the text: an item reads its label once when it appears, and the filter compares against that. -->
              <ShadcnCommandItem v-if="newTag" :key="`new:${newTag}`" :value="newTag" data-testid="tag-create" @select="add(newTag)">
                <Plus aria-hidden="true" />
                <span class="truncate">{{ $t("catalog.tagCreate", { tag: newTag }) }}</span>
              </ShadcnCommandItem>
            </ShadcnCommandGroup>
          </ShadcnCommandList>
        </ShadcnCommand>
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
/** What was typed, when it is a new tag: not set yet and not among the tags in use. */
const newTag = computed(() => {
  const typed = search.value.trim();
  if (!props.create || typed === "") return "";
  const key = tagKey(typed);
  return have.value.has(key) || suggestTags(studio.doc).some((s) => s.key === key) ? "" : typed;
});

function add(tag: string): void {
  search.value = "";
  if (!have.value.has(tagKey(tag))) emit("update:modelValue", [...props.modelValue, tag]);
}
const remove = (tag: string) => emit("update:modelValue", props.modelValue.filter((t) => t !== tag));
</script>
