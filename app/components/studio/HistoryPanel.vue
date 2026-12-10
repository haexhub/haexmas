<template>
  <div class="flex h-full min-h-0 flex-col" data-testid="history-panel">
    <div class="flex items-center gap-1 p-2">
      <UiButtonIcon :label="$t('editor.undo')" :icon="Undo2" size="icon-sm" :disabled="!studio.history.canUndo" @click="studio.undo()" />
      <UiButtonIcon :label="$t('editor.redo')" :icon="Redo2" size="icon-sm" :disabled="!studio.history.canRedo" @click="studio.redo()" />
    </div>
    <ShadcnScrollArea class="min-h-0 flex-1">
      <p v-if="steps.length === 0" class="p-3 text-sm text-muted-foreground">{{ $t("history.empty") }}</p>
      <ol v-else class="flex flex-col px-2 pb-2">
        <li v-for="step in steps" :key="step.seq">
          <button
            type="button"
            class="flex w-full flex-col items-start gap-0.5 rounded-md px-2 py-1.5 text-left hover:bg-hover/60"
            :class="step.undone && 'opacity-50'"
            :data-step="step.seq"
            @click="go(step.seq)"
          >
            <span class="w-full truncate text-sm">{{ step.description }}</span>
            <span class="w-full truncate text-xs text-muted-foreground">
              {{ author(step) }}<template v-if="step.time"> · {{ time(step.time) }}</template>
            </span>
            <span v-if="step.brief" class="w-full truncate text-xs text-muted-foreground">{{ step.brief }}</span>
          </button>
        </li>
      </ol>
    </ShadcnScrollArea>
  </div>
</template>

<script setup lang="ts">
import { Redo2, Undo2 } from "@lucide/vue";
import { CATALOG_SCOPE, type HistoryMeta } from "~/lib/history/history";
import { jumpBatches, jumpTo } from "~/lib/history/jump";

const props = defineProps<{ projectId: string }>();
const { t, locale } = useI18n();
const studio = useStudioStore();
const entries = ref<HistoryMeta[]>([]);

// Newest first.
const steps = computed(() => [...entries.value].sort((a, b) => b.seq - a.seq));

async function load(): Promise<void> {
  entries.value = await studio.services().history.list(props.projectId || CATALOG_SCOPE);
}
watch([() => props.projectId, () => studio.lastRun, () => studio.history], load, { immediate: true });

const author = (step: HistoryMeta): string => (step.authorKind === "agent" ? t("history.agent", { name: step.authorName }) : step.authorKind === "template" ? t("history.template") : t("history.user"));
const time = (date: Date): string => new Intl.DateTimeFormat(locale.value, { dateStyle: "short", timeStyle: "medium" }).format(date);

async function go(seq: number): Promise<void> {
  const jump = jumpTo(entries.value, seq);
  if (!jump) return;
  for (const batch of jumpBatches(jump)) await studio.run([batch], props.projectId).catch(() => undefined);
}
</script>
