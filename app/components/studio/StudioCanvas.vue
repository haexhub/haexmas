<template>
  <div
    ref="el"
    class="relative size-full touch-none overflow-hidden bg-muted outline-none select-none"
    :class="viewport.panning.value ? 'cursor-grabbing' : viewport.panMode.value ? 'cursor-grab' : 'cursor-default'"
    tabindex="0"
    data-testid="studio-canvas"
    @wheel="viewport.handlers.onWheel"
    @pointerdown="interaction.onBackgroundDown"
    @pointermove="interaction.onPointerMove"
    @pointerup="interaction.onPointerUp"
    @pointercancel="interaction.cancel"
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
        <defs>
          <!-- The patterns lie in the plane of the design: they stay calm when a part is moved, turned or scaled. The tones come from the color of the part (DESIGN.md section 8). -->
          <pattern v-for="pattern in patterns" :id="pattern.id" :key="pattern.id" :width="pattern.width" :height="pattern.height" patternUnits="userSpaceOnUse">
            <rect :width="pattern.width" :height="pattern.height" :fill="pattern.base" />
            <path
              v-for="(line, i) in pattern.lines"
              :key="i"
              :d="line.d"
              fill="none"
              :stroke="line.stroke"
              :stroke-width="line.width"
              :stroke-opacity="line.opacity"
              stroke-linecap="round"
            />
          </pattern>
        </defs>
        <g>
          <!-- Fill colors are data of the user (materials and variants), see DESIGN.md section 8. -->
          <path
            v-for="item in scene.items"
            :key="item.id"
            :d="paths.get(item.id)"
            :fill="item.texture ? `url(#${patternId(item.texture, item.color)})` : item.color"
            :fill-opacity="item.opacity"
            fill-rule="evenodd"
            :stroke-dasharray="item.locked ? '5 3' : undefined"
            :class="[item.locked ? 'stroke-foreground' : 'stroke-foreground/30', flashing.has(item.id) && 'studio-flash']"
            stroke-width="1"
            vector-effect="non-scaling-stroke"
            :data-part="item.id"
            @pointerdown.stop="interaction.onPartDown(item.id, $event)"
            @dblclick.stop="interaction.onPartDouble(item.id)"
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
        <line
          v-for="(guide, i) in interaction.guides.value"
          :key="`guide-${i}`"
          :x1="guide.axis === 'x' ? guide.at : guide.from"
          :x2="guide.axis === 'x' ? guide.at : guide.to"
          :y1="guide.axis === 'x' ? guide.from : guide.at"
          :y2="guide.axis === 'x' ? guide.to : guide.at"
          class="pointer-events-none stroke-primary"
          stroke-dasharray="4 3"
          vector-effect="non-scaling-stroke"
          data-testid="snap-guide"
        />
        <rect
          v-if="interaction.band.value"
          :x="Math.min(interaction.band.value.x1, interaction.band.value.x2)"
          :y="Math.min(interaction.band.value.y1, interaction.band.value.y2)"
          :width="Math.abs(interaction.band.value.x2 - interaction.band.value.x1)"
          :height="Math.abs(interaction.band.value.y2 - interaction.band.value.y1)"
          class="pointer-events-none fill-primary/10 stroke-primary"
          vector-effect="non-scaling-stroke"
          data-testid="rubber-band"
        />
      </g>
    </svg>

    <svg class="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
      <Lock v-for="item in lockedItems" :key="`lock-${item.id}`" :x="item.x" :y="item.y" :width="14" :height="14" class="stroke-foreground" data-testid="lock-mark" />
      <g v-if="markerAt" data-testid="finding-marker">
        <circle :cx="markerAt.x" :cy="markerAt.y" r="16" class="fill-none stroke-destructive" stroke-width="2.5" />
        <circle :cx="markerAt.x" :cy="markerAt.y" r="3" class="fill-destructive" />
      </g>
      <g v-if="handles">
        <line :x1="handles.stem[0]" :y1="handles.stem[1]" :x2="handles.rotate[0]" :y2="handles.rotate[1]" class="stroke-primary" />
        <circle :cx="handles.rotate[0]" :cy="handles.rotate[1]" r="6" class="pointer-events-auto cursor-grab fill-background stroke-primary" data-handle="rotate" @pointerdown.stop="interaction.onHandleDown('rotate', $event)" />
        <rect
          v-for="h in handles.points"
          :key="`${h.hx}-${h.hy}`"
          :x="h.sx - 5"
          :y="h.sy - 5"
          width="10"
          height="10"
          class="pointer-events-auto fill-background stroke-primary"
          :style="{ cursor: h.cursor }"
          :data-handle="`${h.hx}-${h.hy}`"
          @pointerdown.stop="interaction.onHandleDown({ hx: h.hx, hy: h.hy }, $event)"
        />
      </g>
    </svg>

    <StudioToolbar class="absolute top-3 left-3" @pointerdown.stop />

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
import { Lock, Maximize2, Redo2, Undo2, ZoomIn, ZoomOut } from "@lucide/vue";
import { buildScene, contourToPath } from "~/lib/render/scene";
import { centerOn, toScreen } from "~/lib/render/viewport";
import { patternId, patternModel, type PatternModel } from "~/lib/render/textures";
import { handlePoint, localBox, toPlane, type Handle } from "~/lib/studio/transform";
import { unionBounds } from "~/lib/geometry/placement";

const props = defineProps<{ projectId: string }>();
const emit = defineEmits<{ drop: [payload: { itemId: string; x: number; y: number }] }>();

const studio = useStudioStore();
const el = ref<HTMLElement | null>(null);
const prefs = useEditorPrefs();
const handTool = computed({ get: () => prefs.tool.value === "pan", set: () => undefined });
const viewport = useViewport(el, handTool);

const scene = computed(() => buildScene(studio.doc, props.projectId));
const selected = computed(() => scene.value.items.filter((item) => studio.selection.includes(item.id) || (item.objectId && studio.selection.includes(item.objectId))));

/** One pattern for each pair of texture and color in the scene. */
const patterns = computed(() => {
  const found = new Map<string, PatternModel>();
  for (const item of scene.value.items) {
    if (!item.texture) continue;
    const id = patternId(item.texture, item.color);
    const model = found.has(id) ? undefined : patternModel(item.texture, item.color);
    if (model) found.set(id, model);
  }
  return [...found.values()];
});

const space = computed(() => {
  const project = studio.doc.projects[props.projectId];
  return project && project.boundsW !== null && project.boundsH !== null ? { width: project.boundsW, height: project.boundsH } : null;
});

const projectId = toRef(props, "projectId");
const interaction = useCanvasInteraction({ projectId, el, viewport, scene, snap: prefs.snap, space });
useEditorKeyboard({ projectId, cancel: interaction.cancel });

// The outlines of the parts are written once per change of the scene; while something is in hand only the outline that
// follows the pointer is written again, so that a frame of a drag stays cheap in a project of 200 parts (SC-005).
const drawn = computed(() => new Map(scene.value.items.map((item) => [item.id, contourToPath(item.contour)] as const)));
const paths = computed(() => {
  const all = new Map(drawn.value);
  for (const id of interaction.preview.value.keys()) {
    const part = studio.doc.parts[id];
    if (part && all.has(id)) all.set(id, contourToPath(interaction.previewContour(part)));
  }
  return all;
});

const CURSORS: Record<string, string> = { "0-0": "nesw-resize", "1-1": "nesw-resize", "0-1": "nwse-resize", "1-0": "nwse-resize", "0.5-0": "ns-resize", "0.5-1": "ns-resize", "0-0.5": "ew-resize", "1-0.5": "ew-resize" };
const HANDLES: Handle[] = [0, 0.5, 1].flatMap((hy) => [0, 0.5, 1].filter((hx) => !(hx === 0.5 && hy === 0.5)).map((hx) => ({ hx, hy }) as Handle));

/** The handles of the selected part, in pixels, so that they keep their size when the view zooms. */
const handles = computed(() => {
  const frame = interaction.handleFrame.value;
  if (!frame) return null;
  const view = viewport.view.value;
  const at = (x: number, y: number) => toScreen(view, x, y);
  const points = HANDLES.map((h) => {
    const p = handlePoint(frame, h);
    const s = at(p.x, p.y);
    return { ...h, sx: s.x, sy: s.y, cursor: CURSORS[`${h.hx}-${h.hy}`]! };
  });
  const box = localBox(frame);
  const top = toPlane(frame, { x: box.minX + box.width / 2, y: box.minY + box.height });
  const away = toPlane(frame, { x: box.minX + box.width / 2, y: box.minY + box.height + 28 / view.scale });
  const stem = at(top.x, top.y);
  const rotate = at(away.x, away.y);
  return { points, stem: [stem.x, stem.y], rotate: [rotate.x, rotate.y] };
});

const lockedItems = computed(() =>
  scene.value.items
    .filter((item) => item.locked)
    .map((item) => {
      const s = toScreen(viewport.view.value, item.bounds.minX, item.bounds.maxY);
      return { id: item.id, x: s.x + 3, y: s.y + 3 };
    }),
);

/** What to show when fitting: the build space, else everything that is drawn. */
const extent = computed(() => {
  if (space.value) return { x: 0, y: 0, width: space.value.width, height: space.value.height };
  const box = unionBounds(scene.value.items.map((item) => item.bounds));
  return box ? { x: box.minX, y: box.minY, width: box.width, height: box.height } : null;
});

/** The place of the finding that was clicked, in pixels; it stays on its place when the view moves. */
const markerAt = computed(() => (studio.marker ? toScreen(viewport.view.value, studio.marker.x, studio.marker.y) : null));
watch(
  () => studio.marker,
  (marker) => {
    if (marker) viewport.view.value = centerOn(viewport.view.value, marker.x, marker.y, viewport.size.value.width, viewport.size.value.height, 2);
  },
);

const zoomPercent = computed(() => Math.round(viewport.view.value.scale * 100));

function fitAll(): void {
  viewport.fit(extent.value ?? { x: 0, y: 0, width: 300, height: 200 });
}

// Fit once the view has a size and there is something to show.
watch([() => viewport.size.value, extent], () => viewport.fitOnce(extent.value ?? { x: 0, y: 0, width: 300, height: 200 }), { immediate: true });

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
