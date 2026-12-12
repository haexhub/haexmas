<template>
  <ShadcnScrollArea class="min-h-0 flex-1" data-testid="object-panel">
    <div class="flex flex-col gap-4 p-3">
      <UiInput :model-value="object.name" :label="$t('builder.name')" @change="(e: Event) => rename((e.target as HTMLInputElement).value)" />
      <p class="text-xs text-muted-foreground">{{ $t("objects.object") }} · {{ $t("objects.parts", { n: members }) }}</p>

      <section class="flex flex-col gap-4">
        <h3 class="text-xs font-semibold text-muted-foreground">{{ $t("property.placement") }}</h3>
        <div class="grid grid-cols-2 gap-x-3 gap-y-4">
          <NumberInput :model-value="object.x" :label="$t('property.x')" @commit="(x: number) => update({ place: { x, y: object.y } })" />
          <NumberInput :model-value="object.y" :label="$t('property.y')" @commit="(y: number) => update({ place: { x: object.x, y } })" />
          <NumberInput :model-value="object.scale" :label="$t('objects.scale')" :min="0" exclusive-min @commit="(s: number) => update({ scale: s })" />
          <NumberInput :model-value="object.rotation" :label="$t('property.rotation')" @commit="(r: number) => update({ rotation: r })" />
          <ShadcnToggle :model-value="object.mirror" variant="outline" class="self-end" @update:model-value="(m: boolean) => update({ mirror: m })">{{ $t("property.mirror") }}</ShadcnToggle>
        </div>
      </section>

      <TagInput :model-value="object.tags" @update:model-value="(tags: string[]) => update({ tags })" />

      <section class="flex flex-col items-start gap-1">
        <ShadcnButton variant="ghost" size="sm" @click="actions.ungroup([object.id])">{{ $t("objects.ungroup") }}</ShadcnButton>
        <ShadcnButton variant="ghost" size="sm" @click="actions.promote(object.id)">{{ $t("objects.promote") }}</ShadcnButton>
        <ShadcnButton variant="ghost" size="sm" @click="actions.duplicate([object.id])">{{ $t("property.duplicate") }}</ShadcnButton>
        <ShadcnButton variant="ghost" size="sm" @click="actions.remove([object.id])">{{ $t("property.delete") }}</ShadcnButton>
      </section>
    </div>
  </ShadcnScrollArea>
</template>

<script setup lang="ts">
import type { PartObject } from "~/lib/document/types";

const props = defineProps<{ object: PartObject; projectId: string }>();
const studio = useStudioStore();
const actions = usePartActions(toRef(props, "projectId"));

const members = computed(() => Object.values(studio.doc.parts).filter((p) => p.objectId === props.object.id).length);
const update = (args: Record<string, unknown>) => studio.run([{ command: "object.update", args: { id: props.object.id, ...args } }], props.projectId).catch(() => undefined);
const rename = (name: string) => (name.trim() !== "" && name.trim() !== props.object.name ? update({ name: name.trim() }) : undefined);
</script>
