<template>
  <div
    ref="el"
    class="relative size-full touch-none overflow-hidden bg-muted outline-none select-none"
    :class="viewport.panning.value ? 'cursor-grabbing' : viewport.spaceDown.value ? 'cursor-grab' : 'cursor-default'"
    tabindex="0"
    data-testid="studio-canvas"
    @wheel="viewport.handlers.onWheel"
    @pointerdown="onBackgroundDown"
    @pointermove="viewport.handlers.onPointerMove"
    @pointerup="viewport.handlers.onPointerUp"
    @pointercancel="viewport.handlers.onPointerUp"
    @dragover.prevent
    @drop.prevent="onDrop"
  >
    <svg class="size-full" role="img" :aria-label="$t('editor.viewLabel')">
      <g :transform="viewport.matrix.value">
        <rect
          v-if="space"
          :x="0"
          :y="0"
          :width="space.width"
          :height="space.height"
          class="fill-background stroke-border"
          vector-effect="non-scaling-stroke"
        />
        <g>
          <!-- Fill colors are data of the user (materials and variants), see DESIGN.md section 8. -->
          <path
            v-for="item in scene.items"
            :key="item.id"
            :d="paths.get(item.id)"
            :fill="item.color"
            :fill-opacity="item.opacity"
            fill-rule="evenodd"
            :stroke-dasharray="item.locked ? '5 3' : undefined"
            :class="[item.locked ? 'stroke-foreground' : 'stroke-foreground/30', flashing.has(item.id) && 'studio-flash']"
            stroke-width="1"
            vector-effect="non-scaling-stroke"
            :data-part="item.id"
            @pointerdown.stop="onPartDown(item.id, $event)"
          />
        </g>
        <path
          v-for="item in selected"
          :key="`sel-${item.id}`"
          :d="paths.get(item.id)"
          fill="none"
          class="pointer-events-none stroke-primary"
          stroke-width="2.5"
          fill-rule="evenodd"
          vector-effect="non-scaling-stroke"
        />
      </g>
    </svg>

    <p v-if="scene.items.length === 0" class="pointer-events-none absolute inset-x-0 top-1/2 mx-auto max-w-sm -translate-y-1/2 px-4 text-center text-sm text-muted-foreground">
      {{ $t("editor.emptyProject") }}
    </p>

    <div class="absolute bottom-3 left-3 flex items-center gap-1 rounded-lg border bg-card p-1" @pointerdown.stop>
      <UiButtonIcon :label="$t('editor.zoomOut')" :icon="ZoomOut" size="icon-sm" @click="viewport.zoomBy(1 / 1.4)" />
      <span class="w-14 text-center text-xs text-muted-foreground tabular-nums" data-testid="zoom-level">{{ zoomPercent }} %</span>
      <UiButtonIcon :label="$t('editor.zoomIn')" :icon="ZoomIn" size="icon-sm" @click="viewport.zoomBy(1.4)" />
      <UiButtonIcon :label="$t('editor.fit')" :icon="Maximize2" size="icon-sm" @click="fitAll" />
    </div>
    <div class="absolute right-3 bottom-3 flex items-center gap-1 rounded-lg border bg-card p-1" @pointerdown.stop>
      <UiButtonIcon :label="$t('editor.undo')" :icon="Undo2" size="icon-sm" :disabled="!studio.history.canUndo" @click="studio.undo()" />
      <UiButtonIcon :label="$t('editor.redo')" :icon="Redo2" size="icon-sm" :disabled="!studio.history.canRedo" @click="studio.redo()" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { Maximize2, Redo2, Undo2, ZoomIn, ZoomOut } from "@lucide/vue";
import { buildScene, contourToPath } from "~/lib/render/scene";
import { unionBounds } from "~/lib/geometry/placement";

const props = defineProps<{ projectId: string }>();
const emit = defineEmits<{ drop: [payload: { itemId: string; x: number; y: number }] }>();

const studio = useStudioStore();
const el = ref<HTMLElement | null>(null);
const viewport = useViewport(el);

const scene = computed(() => buildScene(studio.doc, props.projectId));
const paths = computed(() => new Map(scene.value.items.map((item) => [item.id, contourToPath(item.contour)])));
const selected = computed(() => scene.value.items.filter((item) => studio.selection.includes(item.id) || (item.objectId && studio.selection.includes(item.objectId))));

const space = computed(() => {
  const project = studio.doc.projects[props.projectId];
  return project && project.boundsW !== null && project.boundsH !== null ? { width: project.boundsW, height: project.boundsH } : null;
});

/** What to show when fitting: the build space, else everything that is drawn. */
const extent = computed(() => {
  if (space.value) return { x: 0, y: 0, width: space.value.width, height: space.value.height };
  const box = unionBounds(scene.value.items.map((item) => item.bounds));
  return box ? { x: box.minX, y: box.minY, width: box.width, height: box.height } : null;
});

const zoomPercent = computed(() => Math.round(viewport.view.value.scale * 100));

function fitAll(): void {
  viewport.fit(extent.value ?? { x: 0, y: 0, width: 300, height: 200 });
}

// Fit once the view has a size and there is something to show.
watch([() => viewport.size.value, extent], () => viewport.fitOnce(extent.value ?? { x: 0, y: 0, width: 300, height: 200 }), { immediate: true });

function onBackgroundDown(event: PointerEvent): void {
  viewport.handlers.onPointerDown(event);
  if (viewport.spaceDown.value || event.button !== 0) return;
  studio.select([]);
}

function onPartDown(id: string, event: PointerEvent): void {
  viewport.handlers.onPointerDown(event);
  if (viewport.spaceDown.value || event.button !== 0) return;
  studio.select(event.shiftKey ? [...new Set([...studio.selection, id])] : [id]);
}

function onDrop(event: DragEvent): void {
  const itemId = event.dataTransfer?.getData("application/x-haexmas-item");
  if (!itemId) return;
  const at = viewport.toPlane(event);
  emit("drop", { itemId, x: at.x, y: at.y });
}

// The parts an agent changed light up for a moment (DESIGN.md, "Änderungen durch einen Agenten").
const flashing = ref(new Set<string>());
watch(
  () => studio.lastRun,
  (event) => {
    if (!event || event.input.actor.kind !== "agent") return;
    const ids = new Set(event.output.results.flatMap((r) => r.ids));
    const hit = scene.value.items.filter((item) => ids.has(item.id)).map((item) => item.id);
    if (hit.length === 0) return;
    flashing.value = new Set(hit);
    setTimeout(() => (flashing.value = new Set()), 1600);
  },
);
</script>

<style scoped>
.studio-flash {
  animation: studio-flash 1.6s ease-out;
}
@keyframes studio-flash {
  0%,
  40% {
    stroke: var(--primary);
    stroke-width: 4;
    stroke-opacity: 1;
  }
  100% {
    stroke-width: 1;
  }
}
</style>
