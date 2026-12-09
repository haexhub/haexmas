<template>
  <ShadcnScrollArea class="h-full">
    <div class="flex flex-col gap-3 p-2" data-testid="part-list">
      <section>
        <h2 class="px-2 pb-1 text-xs font-semibold text-muted-foreground">{{ $t("parts.layers") }}</h2>
        <p v-if="view.layers.length === 0" class="px-2 text-sm text-muted-foreground">{{ $t("parts.noLayers") }}</p>
        <ul v-else class="flex flex-col">
          <li
            v-for="layer in view.layers"
            :key="layer.id"
            class="flex items-center gap-2 rounded-md px-2 py-1.5"
            :class="studio.activeLayer === layer.id ? 'bg-hover text-hover-foreground' : 'hover:bg-hover/60'"
            @click="studio.activeLayer = layer.id"
          >
            <UiButtonIcon
              :label="layer.visible ? $t('parts.hide') : $t('parts.show')"
              :icon="layer.visible ? Eye : EyeOff"
              size="icon-sm"
              @click.stop="toggleLayer(layer.id, !layer.visible)"
            />
            <div class="min-w-0 flex-1">
              <div class="truncate text-sm font-medium">{{ layer.name }}</div>
              <div class="truncate text-xs text-muted-foreground tabular-nums">
                {{ $t("parts.thickness", { n: layer.thickness }) }} · {{ $t("parts.depth", { from: round(layer.depth.start), to: round(layer.depth.end) }) }}
              </div>
            </div>
            <ShadcnBadge variant="secondary" class="bg-muted text-muted-foreground">{{ layer.parts }}</ShadcnBadge>
          </li>
        </ul>
        <p v-if="view.layers.length > 0" class="px-2 pt-1 text-xs text-muted-foreground tabular-nums">{{ $t("parts.totalDepth", { n: round(view.totalDepth) }) }}</p>
      </section>

      <section>
        <h2 class="px-2 pb-1 text-xs font-semibold text-muted-foreground">{{ $t("parts.parts") }}</h2>
        <p v-if="view.parts.length === 0" class="px-2 text-sm text-muted-foreground">{{ $t("parts.noParts") }}</p>
        <ul v-else class="flex flex-col">
          <li
            v-for="part in view.parts"
            :key="part.id"
            class="flex items-center gap-2 rounded-md px-2 py-1"
            :class="studio.selection.includes(part.id) ? 'bg-hover text-hover-foreground' : 'hover:bg-hover/60'"
            :data-part-row="part.id"
            @click="studio.select([part.id])"
          >
            <UiButtonIcon
              :label="part.visible ? $t('parts.hide') : $t('parts.show')"
              :icon="part.visible ? Eye : EyeOff"
              size="icon-sm"
              @click.stop="togglePart(part.id, !part.visible)"
            />
            <div class="min-w-0 flex-1">
              <div class="truncate text-sm" :class="!part.visible && 'text-muted-foreground'">{{ part.name }}</div>
              <div class="truncate text-xs text-muted-foreground">
                {{ layerName(part.layerId) }}<span v-if="part.template"> · {{ $t("parts.fromTemplate") }}</span><span v-if="part.katalogNeuer"> · {{ $t("parts.catalogNewer") }}</span>
              </div>
            </div>
            <UiButtonIcon
              :label="part.locked ? $t('parts.unlock') : $t('parts.lock')"
              :icon="part.locked ? Lock : LockOpen"
              size="icon-sm"
              :class="!part.locked && 'opacity-40'"
              @click.stop="toggleLock(part.id, !part.locked)"
            />
          </li>
        </ul>
      </section>
    </div>
  </ShadcnScrollArea>
</template>

<script setup lang="ts">
import { Eye, EyeOff, Lock, LockOpen } from "@lucide/vue";
import { readProject } from "~/lib/document/projectView";

const props = defineProps<{ projectId: string }>();
const studio = useStudioStore();

const view = computed(() => (studio.doc.projects[props.projectId] ? readProject(studio.doc, props.projectId) : emptyView));
const emptyView = { layers: [], parts: [], totalDepth: 0 } as unknown as ReturnType<typeof readProject>;

const round = (n: number): number => Math.round(n * 100) / 100;
const layerName = (id: string | null): string => view.value.layers.find((l) => l.id === id)?.name ?? "";

const toggleLayer = (id: string, visible: boolean) => studio.run([{ command: "layer.update", args: { id, visible } }], props.projectId);
const togglePart = (id: string, visible: boolean) => studio.run([{ command: "part.update", args: { id, visible } }], props.projectId);
// Only the user locks (FR-039); this is the one place that does.
const toggleLock = (id: string, locked: boolean) => studio.run([{ command: "part.lock", args: { ids: [id], locked } }], props.projectId);
</script>
