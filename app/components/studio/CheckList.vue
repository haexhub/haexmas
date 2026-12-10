<template>
  <div class="flex h-full min-h-0 flex-col" data-testid="check-list">
    <div class="flex items-center gap-2 p-3">
      <ShadcnButton size="sm" :disabled="running" data-testid="run-checks" @click="run">{{ running ? $t("checks.running") : $t("checks.run") }}</ShadcnButton>
      <p v-if="result" class="min-w-0 flex-1 truncate text-xs text-muted-foreground">{{ $t("checks.found", { errors: errors.length, hints: hints.length }) }}</p>
    </div>

    <p v-if="failed" class="px-3 pb-2 text-sm text-destructive" role="alert">{{ $t("checks.failed", { reason: failed }) }}</p>
    <p v-else-if="result && result.findings.length === 0" class="px-3 text-sm text-muted-foreground" data-testid="checks-none">{{ $t("checks.none") }}</p>

    <ShadcnScrollArea class="min-h-0 flex-1">
      <ul class="flex flex-col gap-1 px-2 pb-3">
        <li v-for="finding in result?.findings ?? []" :key="finding.id">
          <button
            type="button"
            class="flex w-full items-start gap-2 rounded-md px-2 py-2 text-left hover:bg-hover"
            :class="studio.selection.includes(finding.itemId) && 'bg-hover'"
            :data-finding="finding.id"
            @click="show(finding)"
          >
            <component :is="finding.severity === 'error' ? CircleAlert : Info" class="mt-0.5 size-4 shrink-0" :class="finding.severity === 'error' ? 'text-destructive' : 'text-muted-foreground'" :aria-label="$t(`checks.${finding.severity}`)" />
            <span class="min-w-0 flex-1">
              <span class="block text-sm" :class="finding.severity === 'hint' && 'text-muted-foreground'">{{ sentence(finding) }}</span>
              <span class="block text-xs text-muted-foreground tabular-nums">{{ $t("checks.at", finding.at) }}</span>
            </span>
          </button>
        </li>
      </ul>
    </ShadcnScrollArea>
    <p class="border-t px-3 py-2 text-xs text-muted-foreground">{{ $t("checks.auto") }}</p>
  </div>
</template>

<script setup lang="ts">
import { CircleAlert, Info } from "@lucide/vue";
import { useDebounceFn } from "@vueuse/core";
import { findingText } from "~/lib/checks/text";
import { runChecks, type CheckResult } from "~/lib/checks/run";
import type { Finding } from "~/lib/checks/types";

const props = defineProps<{ projectId: string }>();
const studio = useStudioStore();
const { t } = useI18n();

const result = shallowRef<CheckResult | null>(null);
const running = ref(false);
const failed = ref<string | null>(null);

const errors = computed(() => result.value?.findings.filter((f) => f.severity === "error") ?? []);
const hints = computed(() => result.value?.findings.filter((f) => f.severity === "hint") ?? []);

/** The sentence in the language of the user; the names of the contour problems are texts of their own. */
function sentence(finding: Finding): string {
  const { key, params } = findingText(finding);
  return t(key, { ...params, ...(typeof params.reason === "string" ? { reason: t(params.reason) } : {}) });
}

let again = false;
async function run(): Promise<void> {
  if (running.value) {
    again = true;
    return;
  }
  running.value = true;
  try {
    result.value = await runChecks(studio.doc, props.projectId);
    failed.value = null;
  } catch (error) {
    failed.value = error instanceof Error ? error.message : String(error);
  } finally {
    running.value = false;
    if (again) {
      again = false;
      void run();
    }
  }
}

/** Selects the part and takes the view to the place (FR-064). */
function show(finding: Finding): void {
  studio.select([finding.itemId]);
  studio.showAt(finding.at.x, finding.at.y);
}

// The list follows the design: after a change, once the user stops for a moment.
const later = useDebounceFn(run, 500);
watch(() => studio.doc, () => void later());
watch(() => props.projectId, () => void run());
onMounted(() => void run());
</script>
