<template>
  <ShadcnContextMenu>
    <ShadcnContextMenuTrigger as-child>
      <li
        class="flex items-center gap-2 rounded-md py-1 pr-2"
        :class="[studio.selection.includes(part.id) ? 'bg-hover text-hover-foreground' : 'hover:bg-hover/60', nested ? 'pl-7' : 'pl-2']"
        draggable="true"
        :data-part-row="part.id"
        @click="studio.select(clickSelect(studio.selection, part.id, $event.shiftKey))"
        @contextmenu="studio.selection.includes(part.id) || studio.select([part.id])"
        @dragstart="onDragStart"
      >
        <UiButtonIcon :label="part.visible ? $t('parts.hide') : $t('parts.show')" :icon="part.visible ? Eye : EyeOff" size="icon-sm" @click.stop="toggleVisible" />
        <div class="min-w-0 flex-1">
          <div class="truncate text-sm" :class="!part.visible && 'text-muted-foreground'">{{ part.name }}</div>
          <div class="truncate text-xs text-muted-foreground">
            {{ layerName }}<span v-if="part.template"> · {{ $t("parts.fromTemplate") }}</span><span v-if="part.katalogNeuer"> · {{ $t("parts.catalogNewer") }}</span>
          </div>
        </div>
        <UiButtonIcon
          :label="part.locked ? $t('parts.unlock') : $t('parts.lock')"
          :icon="part.locked ? Lock : LockOpen"
          size="icon-sm"
          :class="!part.locked && 'opacity-40'"
          @click.stop="actions.lock([part.id], !part.locked)"
        />
      </li>
    </ShadcnContextMenuTrigger>
    <ShadcnContextMenuContent>
      <ShadcnContextMenuItem @select="actions.duplicate(rowTargets)">{{ $t("property.duplicate") }}</ShadcnContextMenuItem>
      <ShadcnContextMenuItem v-if="selectedLoose.length > 1" @select="actions.group(selectedLoose)">{{ $t("objects.group") }}</ShadcnContextMenuItem>
      <ShadcnContextMenuItem @select="actions.requestReplace(part.id)">{{ $t("property.replace") }}</ShadcnContextMenuItem>
      <ShadcnContextMenuItem @select="actions.promote(part.id)">{{ $t("property.promote") }}</ShadcnContextMenuItem>
      <ShadcnContextMenuItem @select="actions.lock([part.id], !part.locked)">{{ part.locked ? $t("parts.unlock") : $t("parts.lock") }}</ShadcnContextMenuItem>
      <ShadcnContextMenuItem @select="actions.remove(rowTargets)">{{ $t("property.delete") }}</ShadcnContextMenuItem>
    </ShadcnContextMenuContent>
  </ShadcnContextMenu>
</template>

<script setup lang="ts">
import { Eye, EyeOff, Lock, LockOpen } from "@lucide/vue";
import type { PartView } from "~/lib/document/projectView";
import { clickSelect } from "~/lib/studio/selection";

const props = defineProps<{ part: PartView; layerName: string; projectId: string; nested?: boolean }>();
const studio = useStudioStore();
const actions = usePartActions(toRef(props, "projectId"));

/** What a menu action works on: the whole selection when the row belongs to it, else just the row. */
const rowTargets = computed(() => (studio.selection.includes(props.part.id) ? studio.selection : [props.part.id]));
const selectedLoose = computed(() => studio.selection.filter((id) => studio.doc.parts[id] && !studio.doc.parts[id]!.objectId));

const toggleVisible = () => studio.run([{ command: "part.update", args: { id: props.part.id, visible: !props.part.visible } }], props.projectId).catch(() => undefined);

function onDragStart(event: DragEvent): void {
  event.dataTransfer?.setData("application/x-haexmas-row", `part:${props.part.id}`);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
}
</script>
