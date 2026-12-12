<template>
  <div class="flex h-full min-h-0 flex-col" data-testid="property-panel">
    <p v-if="studio.selection.length === 0" class="p-4 text-sm text-muted-foreground">{{ $t("property.nothing") }}</p>

    <ObjectPanel v-else-if="soleObject" :object="soleObject" :project-id="projectId" />

    <div v-else-if="studio.selection.length > 1" class="flex flex-col gap-3 p-3">
      <p class="text-sm font-medium">{{ $t("property.many", { n: studio.selection.length }) }}</p>
      <div class="flex gap-2">
        <ShadcnButton variant="secondary" size="sm" @click="actions.duplicate(ids)">{{ $t("property.duplicate") }}</ShadcnButton>
        <ShadcnButton variant="secondary" size="sm" @click="actions.remove(ids)">{{ $t("property.delete") }}</ShadcnButton>
      </div>
    </div>

    <ShadcnScrollArea v-else-if="part" class="min-h-0 flex-1">
      <div class="flex flex-col gap-4 p-3">
        <UiInput :model-value="part.name" :label="$t('builder.name')" @change="(e: Event) => rename((e.target as HTMLInputElement).value)" />

        <section class="flex flex-col gap-4">
          <h3 class="text-xs font-semibold text-muted-foreground">{{ $t("property.placement") }}</h3>
          <div class="grid grid-cols-2 gap-x-3 gap-y-4">
            <NumberInput :model-value="part.x" :label="$t('property.x')" @commit="(x: number) => update({ place: { x, y: part!.y } })" />
            <NumberInput :model-value="part.y" :label="$t('property.y')" @commit="(y: number) => update({ place: { x: part!.x, y } })" />
            <template v-if="fixedSizes">
              <UiSelect :model-value="currentSize" :options="sizeOptions" :label="$t('property.size')" class="col-span-2" @update:model-value="(v) => v && pickSize(v)" />
            </template>
            <template v-else>
              <NumberInput :model-value="width" :label="$t('builder.width')" :min="0" exclusive-min @commit="(w: number) => update({ size: { width: w, height: height } })" />
              <NumberInput :model-value="height" :label="$t('builder.height')" :min="0" exclusive-min @commit="(h: number) => update({ size: { width: width, height: h } })" />
              <p v-if="limits" class="col-span-2 px-1 text-xs text-muted-foreground" data-testid="size-limits">{{ limits }}</p>
              <p v-if="outside" class="col-span-2 px-1 text-xs text-destructive" role="alert">{{ $t("property.sizeOutside") }}</p>
            </template>
            <NumberInput :model-value="part.rotation" :label="$t('property.rotation')" @commit="(r: number) => update({ rotation: r })" />
            <ShadcnToggle :model-value="part.mirror" variant="outline" class="self-end" @update:model-value="(m: boolean) => update({ mirror: m })">{{ $t("property.mirror") }}</ShadcnToggle>
          </div>
          <div class="flex items-center gap-3">
            <div class="grid grid-cols-3 gap-0.5" role="group" :aria-label="$t('property.anchor')">
              <button
                v-for="a in anchors"
                :key="`${a.x}-${a.y}`"
                type="button"
                class="size-5 rounded-sm border"
                :class="a.x === part.anchorX && a.y === part.anchorY ? 'border-primary bg-primary' : 'bg-card hover:bg-hover'"
                :aria-label="$t('property.anchorAt', { x: a.x, y: a.y })"
                :aria-pressed="a.x === part.anchorX && a.y === part.anchorY"
                @click="update({ anchor: { x: a.x, y: a.y } })"
              />
            </div>
            <span class="text-xs text-muted-foreground">{{ $t("property.anchor") }}</span>
          </div>
        </section>

        <section class="flex flex-col gap-4">
          <h3 class="text-xs font-semibold text-muted-foreground">{{ $t("property.build") }}</h3>
          <UiSelect :model-value="part.variantId" :options="variantOptions" :label="$t('property.variant')" :disabled="variantOptions.length === 0" @update:model-value="(v) => v && v !== part!.variantId && update({ variant: v })" />
          <UiSelect :model-value="part.fassung.color.id" :options="colorOptions" :label="$t('property.color')" :disabled="colorOptions.length === 0" data-testid="part-color" @update:model-value="(c) => c && c !== part!.fassung.color.id && update({ color: c })" />
          <ShadcnButton variant="ghost" size="sm" class="self-start" data-testid="new-variant" @click="newVariantOpen = true">{{ $t("property.newVariant") }}</ShadcnButton>
          <UiSelect :model-value="part.layerId ?? ''" :options="layerOptions" :label="$t('property.layer')" @update:model-value="(v) => v && v !== part!.layerId && update({ layer: v })" />
          <div class="grid grid-cols-2 gap-x-3 gap-y-4">
            <NumberInput :model-value="part.ownThickness ?? part.fassung.material.thickness" :label="$t('property.thickness')" :min="0" exclusive-min @commit="(n: number) => update({ ownThickness: n })" />
            <ShadcnButton variant="ghost" size="sm" class="self-end" :disabled="part.ownThickness === null" @click="update({ clearOwnThickness: true })">{{ $t("property.layerThickness") }}</ShadcnButton>
            <NumberInput :model-value="part.depthOffset" :label="$t('property.depthOffset')" @commit="(n: number) => update({ depthOffset: n })" />
          </div>
          <TagInput :model-value="part.tags" @update:model-value="(tags: string[]) => update({ tags })" />
        </section>

        <TemplatePanel :part="part" />

        <section class="flex flex-col items-start gap-1">
          <ShadcnButton v-if="stale" variant="secondary" size="sm" @click="refresh">{{ $t("property.refresh") }}</ShadcnButton>
          <ShadcnButton variant="ghost" size="sm" @click="actions.requestReplace(part.id)">{{ $t("property.replace") }}</ShadcnButton>
          <ShadcnButton variant="ghost" size="sm" @click="actions.promote(part.id)">{{ $t("property.promote") }}</ShadcnButton>
          <ShadcnButton variant="ghost" size="sm" @click="actions.duplicate([part.id])">{{ $t("property.duplicate") }}</ShadcnButton>
          <ShadcnButton variant="ghost" size="sm" @click="actions.remove([part.id])">{{ $t("property.delete") }}</ShadcnButton>
        </section>
      </div>
    </ShadcnScrollArea>

    <NewVariantDialog v-if="part" :open="newVariantOpen" :part-id="part.id" :project-id="projectId" @close="newVariantOpen = false" />
  </div>
</template>

<script setup lang="ts">
import { variantColors } from "~/lib/catalog/variantColors";
import { variantLabel } from "~/lib/catalog/variantLabel";
import { contourBounds } from "~/lib/geometry/contour";

const props = defineProps<{ projectId: string }>();
const { t } = useI18n();
const studio = useStudioStore();
const actions = usePartActions(toRef(props, "projectId"));
const newVariantOpen = ref(false);

const parts = computed(() =>
  Object.values(studio.doc.parts).filter((p) => p.projectId === props.projectId && studio.selection.some((id) => id === p.id || id === p.objectId)),
);
/** One object alone in the selection: its own properties instead of those of its parts. */
const soleObject = computed(() => (studio.selection.length === 1 ? studio.doc.objects[studio.selection[0]!] : undefined));
const part = computed(() => (parts.value.length === 1 ? parts.value[0] : undefined));
const ids = computed(() => studio.selection);

const base = computed(() => (part.value ? contourBounds(part.value.fassung.contour) : null));
const round2 = (n: number) => Math.round(n * 100) / 100;
const width = computed(() => (part.value && base.value ? round2(base.value.width * part.value.scaleX) : 0));
const height = computed(() => (part.value && base.value ? round2(base.value.height * part.value.scaleY) : 0));

const fixedSizes = computed(() => (part.value?.fassung.size.mode === "fixed" ? part.value.fassung.size.sizes ?? [] : null));
const sizeText = (w: number, h: number) => `${round2(w)} × ${round2(h)}`;
const sizeOptions = computed(() => (fixedSizes.value ?? []).map(([w, h]) => ({ value: `${w}x${h}`, label: `${sizeText(w, h)} mm` })));
const currentSize = computed(() => {
  const match = (fixedSizes.value ?? []).find(([w, h]) => Math.abs(w - width.value) < 0.05 && Math.abs(h - height.value) < 0.05);
  return match ? `${match[0]}x${match[1]}` : "";
});

/** Free sizes: the limits the variant sets, shown at the field. Leaving them does not stop saving; it is reported as a finding (FR-026). */
const limits = computed(() => {
  const size = part.value?.fassung.size;
  if (!size || size.mode !== "free" || (!size.min && !size.max)) return "";
  return [size.min ? t("property.min", { size: sizeText(size.min.w, size.min.h) }) : "", size.max ? t("property.max", { size: sizeText(size.max.w, size.max.h) }) : ""].filter(Boolean).join(" · ");
});
const outside = computed(() => {
  const size = part.value?.fassung.size;
  if (!size || size.mode !== "free") return false;
  return Boolean((size.min && (width.value < size.min.w || height.value < size.min.h)) || (size.max && (width.value > size.max.w || height.value > size.max.h)));
});

const anchors = [0, 0.5, 1].flatMap((y) => [0, 0.5, 1].map((x) => ({ x, y }))).reverse();

const variantOptions = computed(() => {
  const p = part.value;
  if (!p) return [];
  return Object.values(studio.doc.catalogVariants)
    .filter((v) => v.itemId === p.catalogItemId)
    .sort((a, b) => a.position - b.position)
    .map((v) => ({ value: v.id, label: variantLabel(studio.doc, v, (n) => t("variants.colorsCount", { n })) }));
});
/** The colors the variant of the part can be had in; empty when the variant is gone from the catalog. */
const colorOptions = computed(() => {
  const v = part.value ? studio.doc.catalogVariants[part.value.variantId] : undefined;
  return v && v.itemId === part.value?.catalogItemId ? variantColors(studio.doc, v).map((c) => ({ value: c.id, label: c.name })) : [];
});
const layerOptions = computed(() =>
  Object.values(studio.doc.layers)
    .filter((l) => l.projectId === props.projectId)
    .sort((a, b) => a.position - b.position)
    .map((l) => ({ value: l.id, label: l.name })),
);
const stale = computed(() => {
  const p = part.value;
  const item = p ? studio.doc.catalogItems[p.catalogItemId] : undefined;
  return Boolean(p && item && item.revision > p.catalogRevision);
});

const run = (commands: Parameters<typeof studio.run>[0]) => studio.run(commands, props.projectId).catch(() => undefined);
const update = (args: Record<string, unknown>) => (part.value ? run([{ command: "part.update", args: { id: part.value.id, ...args } }]) : undefined);
const rename = (name: string) => (name.trim() !== "" && name.trim() !== part.value?.name ? update({ name: name.trim() }) : undefined);
const pickSize = (key: string) => {
  const [w, h] = key.split("x").map(Number) as [number, number];
  return update({ size: { width: w, height: h } });
};
const refresh = () => (part.value ? run([{ command: "part.refresh", args: { id: part.value.id } }]) : undefined);

</script>
