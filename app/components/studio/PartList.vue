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
            :class="[studio.activeLayer === layer.id ? 'bg-hover text-hover-foreground' : 'hover:bg-hover/60', dropLayer === layer.id && 'ring-2 ring-primary']"
            draggable="true"
            :data-layer-row="layer.id"
            @click="studio.activeLayer = layer.id"
            @dragstart="onDragStart($event, 'layer', layer.id)"
            @dragover.prevent="dropLayer = layer.id"
            @dragleave="dropLayer = null"
            @drop.prevent="onDropOnLayer(layer.id, $event)"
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
            <LayerEditor v-if="layerRows[layer.id]" :layer="layerRows[layer.id]!" :project-id="projectId" />
          </li>
        </ul>
        <div class="flex items-center gap-1 px-2 pt-1" @dragover.prevent @drop.prevent="onDropOnLayer(null, $event)">
          <ShadcnButton variant="ghost" size="sm" data-testid="add-layer" @click="addLayer">{{ $t("layers.add") }}</ShadcnButton>
          <p v-if="view.layers.length > 1" class="text-xs text-muted-foreground">{{ $t("layers.dragHint") }}</p>
        </div>
        <p v-if="view.layers.length > 0" class="px-2 pt-1 text-xs text-muted-foreground tabular-nums">{{ $t("parts.totalDepth", { n: round(view.totalDepth) }) }}</p>
      </section>

      <section>
        <h2 class="px-2 pb-1 text-xs font-semibold text-muted-foreground">{{ $t("parts.parts") }}</h2>
        <p v-if="view.parts.length === 0" class="px-2 text-sm text-muted-foreground">{{ $t("parts.noParts") }}</p>
        <ul v-else class="flex flex-col">
          <ShadcnContextMenu v-for="part in view.parts" :key="part.id">
           <ShadcnContextMenuTrigger as-child>
          <li
            class="flex items-center gap-2 rounded-md px-2 py-1"
            :class="studio.selection.includes(part.id) ? 'bg-hover text-hover-foreground' : 'hover:bg-hover/60'"
            draggable="true"
            :data-part-row="part.id"
            @click="studio.select(clickSelect(studio.selection, part.id, $event.shiftKey))"
            @contextmenu="studio.selection.includes(part.id) || studio.select([part.id])"
            @dragstart="onDragStart($event, 'part', part.id)"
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
           </ShadcnContextMenuTrigger>
           <ShadcnContextMenuContent>
             <ShadcnContextMenuItem @select="actions.duplicate(targetsOf(part.id))">{{ $t("property.duplicate") }}</ShadcnContextMenuItem>
             <ShadcnContextMenuItem @select="actions.requestReplace(part.id)">{{ $t("property.replace") }}</ShadcnContextMenuItem>
             <ShadcnContextMenuItem @select="actions.promote(part.id)">{{ $t("property.promote") }}</ShadcnContextMenuItem>
             <ShadcnContextMenuItem @select="toggleLock(part.id, !part.locked)">{{ part.locked ? $t("parts.unlock") : $t("parts.lock") }}</ShadcnContextMenuItem>
             <ShadcnContextMenuItem @select="actions.remove(targetsOf(part.id))">{{ $t("property.delete") }}</ShadcnContextMenuItem>
           </ShadcnContextMenuContent>
          </ShadcnContextMenu>
        </ul>
      </section>
    </div>
  </ShadcnScrollArea>
</template>

<script setup lang="ts">
import { Eye, EyeOff, Lock, LockOpen } from "@lucide/vue";
import { readProject } from "~/lib/document/projectView";
import { reorderIds } from "~/lib/studio/reorder";
import { clickSelect } from "~/lib/studio/selection";

const props = defineProps<{ projectId: string }>();
const studio = useStudioStore();
const { t } = useI18n();
const actions = usePartActions(toRef(props, "projectId"));
const dropLayer = ref<string | null>(null);

const view = computed(() => (studio.doc.projects[props.projectId] ? readProject(studio.doc, props.projectId) : emptyView));
const emptyView = { layers: [], parts: [], totalDepth: 0 } as unknown as ReturnType<typeof readProject>;

const round = (n: number): number => Math.round(n * 100) / 100;
const layerName = (id: string | null): string => view.value.layers.find((l) => l.id === id)?.name ?? "";

const run = (commands: Parameters<typeof studio.run>[0]) => studio.run(commands, props.projectId).catch(() => undefined);
const toggleLayer = (id: string, visible: boolean) => run([{ command: "layer.update", args: { id, visible } }]);
const togglePart = (id: string, visible: boolean) => run([{ command: "part.update", args: { id, visible } }]);
// Only the user locks (FR-039); this is the one place that does.
const toggleLock = (id: string, locked: boolean) => run([{ command: "part.lock", args: { ids: [id], locked } }]);

const layerRows = computed(() => Object.fromEntries(Object.values(studio.doc.layers).filter((l) => l.projectId === props.projectId).map((l) => [l.id, l])));
/** What a menu action on a row works on: the whole selection when the row belongs to it, else just the row. */
const targetsOf = (id: string): string[] => (studio.selection.includes(id) ? studio.selection.filter((s) => studio.doc.parts[s]) : [id]);

const addLayer = () =>
  run([{ command: "layer.create", args: { project: props.projectId, name: t("layers.newName", { n: view.value.layers.length + 1 }) } }]);

const ROW = "application/x-haexmas-row";
function onDragStart(event: DragEvent, kind: "part" | "layer", id: string): void {
  event.dataTransfer?.setData(ROW, `${kind}:${id}`);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
}

/** A part dropped on a layer goes onto it; a layer dropped on a layer goes in front of it, `before` null puts it at the front of all (FR-056). */
function onDropOnLayer(before: string | null, event: DragEvent): void {
  dropLayer.value = null;
  const [kind, id] = (event.dataTransfer?.getData(ROW) ?? "").split(":");
  if (!id) return;
  if (kind === "part" && before) void actions.moveToLayer(id, before);
  else if (kind === "layer") {
    const order = view.value.layers.map((l) => l.id);
    const next = reorderIds(order, id, before);
    if (next.join() !== order.join()) void run([{ command: "layer.reorder", args: { project: props.projectId, order: next } }]);
  }
}
</script>
