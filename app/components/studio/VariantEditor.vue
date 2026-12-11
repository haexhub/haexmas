<template>
  <section class="flex flex-col gap-4" data-testid="variant-editor">
    <div class="flex items-center">
      <h2 class="flex-1 text-sm font-semibold">{{ $t("variants.title") }}</h2>
      <ShadcnButton variant="secondary" size="sm" @click="add">{{ $t("variants.add") }}</ShadcnButton>
    </div>
    <p v-if="variants.length === 0" class="text-sm text-muted-foreground">{{ $t("variants.none") }}</p>
    <VariantRow v-for="(v, i) in variants" :key="v.id" :variant="v" :index="i" />
  </section>
</template>

<script setup lang="ts">
const props = defineProps<{ itemId: string }>();
const studio = useStudioStore();

const variants = computed(() =>
  Object.values(studio.doc.catalogVariants)
    .filter((v) => v.itemId === props.itemId)
    .sort((a, b) => a.position - b.position),
);

/** A new variant starts from the first material there is; the user changes it right after. */
function add(): void {
  const material = Object.values(studio.doc.materials).sort((a, b) => a.name.localeCompare(b.name))[0];
  void studio.run([{ command: "variant.create", args: { item: props.itemId, ...(material ? { material: material.id } : {}) } }]).catch(() => undefined);
}
</script>
