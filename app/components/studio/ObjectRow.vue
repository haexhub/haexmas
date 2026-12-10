<template>
  <ShadcnCollapsible v-model:open="open" as="li" class="flex flex-col">
    <ShadcnContextMenu>
      <ShadcnContextMenuTrigger as-child>
        <div
          class="flex items-center gap-1 rounded-md py-1 pr-2 pl-1"
          :class="studio.selection.includes(object.id) ? 'bg-hover text-hover-foreground' : 'hover:bg-hover/60'"
          :data-object-row="object.id"
          @click="studio.select(clickSelect(studio.selection, object.id, $event.shiftKey))"
          @contextmenu="studio.selection.includes(object.id) || studio.select([object.id])"
        >
          <ShadcnCollapsibleTrigger as-child>
            <UiButtonIcon :label="open ? $t('parts.collapse') : $t('parts.expand')" :icon="open ? ChevronDown : ChevronRight" size="icon-sm" @click.stop />
          </ShadcnCollapsibleTrigger>
          <UiButtonIcon :label="object.visible ? $t('parts.hide') : $t('parts.show')" :icon="object.visible ? Eye : EyeOff" size="icon-sm" @click.stop="toggleVisible" />
          <div class="min-w-0 flex-1">
            <div class="truncate text-sm font-medium" :class="!object.visible && 'text-muted-foreground'">{{ object.name }}</div>
            <div class="truncate text-xs text-muted-foreground">{{ $t("objects.object") }} · {{ $t("objects.parts", { n: object.parts.length }) }}</div>
          </div>
          <UiButtonIcon
            :label="object.locked ? $t('objects.unlock') : $t('objects.lock')"
            :icon="object.locked ? Lock : LockOpen"
            size="icon-sm"
            :class="!object.locked && 'opacity-40'"
            @click.stop="actions.lock([object.id], !object.locked)"
          />
        </div>
      </ShadcnContextMenuTrigger>
      <ShadcnContextMenuContent>
        <ShadcnContextMenuItem @select="actions.ungroup([object.id])">{{ $t("objects.ungroup") }}</ShadcnContextMenuItem>
        <ShadcnContextMenuItem @select="actions.duplicate([object.id])">{{ $t("property.duplicate") }}</ShadcnContextMenuItem>
        <ShadcnContextMenuItem @select="actions.promote(object.id)">{{ $t("objects.promote") }}</ShadcnContextMenuItem>
        <ShadcnContextMenuItem @select="actions.lock([object.id], !object.locked)">{{ object.locked ? $t("objects.unlock") : $t("objects.lock") }}</ShadcnContextMenuItem>
        <ShadcnContextMenuItem @select="actions.remove([object.id])">{{ $t("property.delete") }}</ShadcnContextMenuItem>
      </ShadcnContextMenuContent>
    </ShadcnContextMenu>
    <ShadcnCollapsibleContent>
      <ul class="flex flex-col">
        <PartRow v-for="part in members" :key="part.id" :part="part" :layer-name="layerName(part.layerId)" :project-id="projectId" nested />
      </ul>
    </ShadcnCollapsibleContent>
  </ShadcnCollapsible>
</template>

<script setup lang="ts">
import { ChevronDown, ChevronRight, Eye, EyeOff, Lock, LockOpen } from "@lucide/vue";
import type { PartView, ProjectView } from "~/lib/document/projectView";
import { clickSelect } from "~/lib/studio/selection";

const props = defineProps<{ object: ProjectView["objects"][number]; parts: PartView[]; layerName: (id: string | null) => string; projectId: string }>();
const studio = useStudioStore();
const actions = usePartActions(toRef(props, "projectId"));
const open = ref(false);

const members = computed(() => props.parts.filter((p) => p.objectId === props.object.id));
// An object that holds the selected part is open, so the part can be seen.
watch(() => studio.selection, (ids) => { if (ids.some((id) => members.value.some((p) => p.id === id))) open.value = true; });

const toggleVisible = () => studio.run([{ command: "object.update", args: { id: props.object.id, visible: !props.object.visible } }], props.projectId).catch(() => undefined);
</script>
