<template>
  <ShadcnDialog :open="open" @update:open="(v: boolean) => !v && emit('close')">
    <ShadcnDialogContent class="max-w-md" data-testid="tag-manager">
      <ShadcnDialogHeader>
        <ShadcnDialogTitle>{{ $t("tags.title") }}</ShadcnDialogTitle>
        <ShadcnDialogDescription>{{ $t("tags.hint") }}</ShadcnDialogDescription>
      </ShadcnDialogHeader>
      <ShadcnScrollArea class="max-h-[60vh]">
        <p v-if="tags.length === 0" class="text-sm text-muted-foreground">{{ $t("tags.none") }}</p>
        <ul class="flex flex-col gap-2 pr-3">
          <li v-for="entry in tags" :key="entry.key" class="flex items-center gap-2" :data-tag="entry.key">
            <UiInput :model-value="entry.tag" :label="$t('tags.name')" class="flex-1" @change="(e: Event) => rename(entry.tag, e)" />
            <span class="mt-5 w-16 text-right text-xs text-muted-foreground">{{ $t("tags.count", { n: entry.count }) }}</span>
          </li>
        </ul>
      </ShadcnScrollArea>
    </ShadcnDialogContent>
  </ShadcnDialog>
</template>

<script setup lang="ts">
import { suggestTags } from "~/lib/catalog/tags";

defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: [] }>();
const studio = useStudioStore();

const tags = computed(() => suggestTags(studio.doc).sort((a, b) => a.tag.localeCompare(b.tag)));

/** An empty or unchanged name leaves the tag as it is; a name that exists already merges the two. */
function rename(from: string, event: Event): void {
  const input = event.target as HTMLInputElement;
  const to = input.value.trim();
  if (to === "" || to === from) {
    input.value = from;
    return;
  }
  studio.run([{ command: "tag.rename_all", args: { from, to } }]).catch(() => {
    input.value = from;
  });
}
</script>
