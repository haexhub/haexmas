<template>
  <ShadcnPopover>
    <ShadcnPopoverTrigger as-child>
      <UiButtonIcon :label="$t('project.settings')" :icon="Settings2" size="icon-sm" data-testid="project-settings" />
    </ShadcnPopoverTrigger>
    <ShadcnPopoverContent class="flex w-72 flex-col gap-2" data-testid="project-settings-panel">
      <UiInput :model-value="project.name" :label="$t('builder.name')" @change="(e: Event) => rename((e.target as HTMLInputElement).value)" />
      <div v-if="project.boundsW !== null && project.boundsH !== null" class="grid grid-cols-2 gap-x-3 gap-y-4">
        <NumberInput :model-value="project.boundsW" :label="$t('project.width')" :min="0" exclusive-min @commit="(n: number) => setBounds(n, project.boundsH!)" />
        <NumberInput :model-value="project.boundsH" :label="$t('project.height')" :min="0" exclusive-min @commit="(n: number) => setBounds(project.boundsW!, n)" />
      </div>
      <div v-else class="flex flex-col gap-1">
        <p class="text-xs text-muted-foreground">{{ $t("project.noBounds") }}</p>
        <ShadcnButton size="sm" variant="secondary" data-testid="project-add-bounds" @click="setBounds(DEFAULT_W, DEFAULT_H)">
          {{ $t("project.addBounds", { w: DEFAULT_W, h: DEFAULT_H }) }}
        </ShadcnButton>
      </div>
    </ShadcnPopoverContent>
  </ShadcnPopover>
</template>

<script setup lang="ts">
import { Settings2 } from "@lucide/vue";
import type { Project } from "~/lib/document/types";

const props = defineProps<{ project: Project }>();
const studio = useStudioStore();
const DEFAULT_W = 300;
const DEFAULT_H = 200;

const run = (commands: Parameters<typeof studio.run>[0]) => studio.run(commands, props.project.id).catch(() => undefined);
const rename = (name: string) => (name.trim() !== "" && name.trim() !== props.project.name ? run([{ command: "project.rename", args: { project: props.project.id, name: name.trim() } }]) : undefined);
const setBounds = (width: number, height: number) => run([{ command: "project.set_bounds", args: { project: props.project.id, width, height } }]);
</script>
