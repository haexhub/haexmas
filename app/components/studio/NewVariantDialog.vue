<template>
  <ShadcnDialog :open="open" @update:open="(v: boolean) => !v && emit('close')">
    <ShadcnDialogContent class="max-w-md" data-testid="new-variant-dialog">
      <ShadcnDialogHeader>
        <ShadcnDialogTitle>{{ $t("property.newVariantTitle") }}</ShadcnDialogTitle>
        <ShadcnDialogDescription>{{ $t("property.newVariantHint", { name: item?.name ?? "" }) }}</ShadcnDialogDescription>
      </ShadcnDialogHeader>
      <div class="flex items-end gap-3">
        <UiSelect v-model="material" :options="materialOptions" :label="$t('catalog.material')" class="flex-1" />
        <ColorSwatch v-model="color" :label="$t('catalog.color')" :empty-label="$t('variants.colorOfMaterial')" />
      </div>
      <ShadcnDialogFooter>
        <ShadcnButton variant="ghost" @click="emit('close')">{{ $t("common.cancel") }}</ShadcnButton>
        <ShadcnButton :disabled="!material || busy" data-testid="create-variant" @click="create">{{ $t("property.newVariantCreate") }}</ShadcnButton>
      </ShadcnDialogFooter>
    </ShadcnDialogContent>
  </ShadcnDialog>
</template>

<script setup lang="ts">
const props = defineProps<{ open: boolean; partId: string; projectId: string }>();
const emit = defineEmits<{ close: [] }>();
const studio = useStudioStore();

const part = computed(() => studio.doc.parts[props.partId]);
const item = computed(() => (part.value ? studio.doc.catalogItems[part.value.catalogItemId] : undefined));
const material = ref("");
const color = ref<string | null>(null);
const busy = ref(false);

const materialOptions = computed(() =>
  Object.values(studio.doc.materials)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((m) => ({ value: m.id, label: m.name })),
);

// Starts from what the part has now, so that only the change needs to be made.
watch(
  () => props.open,
  (open) => {
    if (!open) return;
    material.value = part.value?.fassung.material.id ?? materialOptions.value[0]?.value ?? "";
    color.value = null;
  },
  { immediate: true },
);

/** Creates the variant in the catalog (its own history), then switches the part to it (the history of the project). */
async function create(): Promise<void> {
  if (!item.value || !material.value) return;
  busy.value = true;
  try {
    const made = await studio.run([{ command: "variant.create", args: { item: item.value.id, material: material.value, ...(color.value ? { color: color.value } : {}) } }], "catalog");
    await studio.run([{ command: "part.update", args: { id: props.partId, variant: made.results[0]!.ids[0]! } }], props.projectId);
    emit("close");
  } catch {
    // The reason is a toast already; the dialog stays open.
  } finally {
    busy.value = false;
  }
}
</script>
