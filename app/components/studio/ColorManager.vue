<template>
  <section class="flex flex-col gap-4" data-testid="color-manager">
    <h3 class="text-sm font-semibold">{{ $t("materials.colors") }}</h3>
    <ul class="flex flex-col gap-2">
      <li v-for="c in colors" :key="c.id" class="flex flex-col gap-4 rounded-lg border bg-card p-3" :data-color-row="c.id">
        <div class="flex items-start gap-3">
          <ColorDot :value="c.value" :texture="c.texture" size="lg" class="mt-6" />
          <UiInput :model-value="c.name" :label="$t('colors.name')" class="flex-1" @change="(e: Event) => change(c.id, { name: (e.target as HTMLInputElement).value })" />
          <UiInput :model-value="c.value" :label="$t('colors.value')" class="w-32" @change="(e: Event) => change(c.id, { value: (e.target as HTMLInputElement).value })" />
          <UiSelect :model-value="c.transparency" :options="transparencyOptions" :label="$t('colors.transparency')" class="w-36" @update:model-value="(v) => v && v !== c.transparency && change(c.id, { transparency: v })" />
          <UiButtonDelete :label="$t('materials.deleteColor')" class="mt-5" @click="remove(c.id)" />
        </div>
        <TexturePicker :model-value="c.texture" :color="c.value" @update:model-value="(key) => change(c.id, key ? { texture: key } : { clearTexture: true })" />
      </li>
    </ul>
    <p class="text-xs text-muted-foreground">{{ $t("materials.colorHint") }}</p>
  </section>
</template>

<script setup lang="ts">
const { t } = useI18n();
const studio = useStudioStore();

const colors = computed(() => Object.values(studio.doc.colors).sort((a, b) => a.name.localeCompare(b.name)));
const transparencyOptions = computed(() => (["opaque", "translucent", "clear"] as const).map((v) => ({ value: v, label: t(`colors.${v}`) })));

const change = (id: string, args: Record<string, unknown>) => studio.run([{ command: "color.update", args: { id, ...args } }]).catch(() => undefined);
const remove = (id: string) => studio.run([{ command: "color.delete", args: { id } }]).catch(() => undefined);
</script>
