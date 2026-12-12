<template>
  <ShadcnDialog :open="open" @update:open="(v: boolean) => !v && emit('close')">
    <ShadcnDialogContent class="max-w-2xl" data-testid="material-manager">
      <ShadcnDialogHeader>
        <ShadcnDialogTitle>{{ $t("materials.title") }}</ShadcnDialogTitle>
        <ShadcnDialogDescription>{{ $t("materials.hint") }}</ShadcnDialogDescription>
      </ShadcnDialogHeader>
      <ShadcnScrollArea class="max-h-[60vh]">
        <div class="flex flex-col gap-4 pr-3">
          <section class="flex flex-col gap-4">
            <div class="flex items-center">
              <h3 class="flex-1 text-sm font-semibold">{{ $t("materials.materials") }}</h3>
              <ShadcnButton size="sm" variant="secondary" :disabled="!firstColor" data-testid="add-material" @click="add">{{ $t("materials.add") }}</ShadcnButton>
            </div>
            <p v-if="materials.length === 0" class="text-sm text-muted-foreground">{{ $t("materials.none") }}</p>
            <MaterialRow v-for="m in materials" :key="m.id" :material="m" />
            <datalist id="material-kinds">
              <option v-for="kind in kinds" :key="kind" :value="kind" />
            </datalist>
          </section>
          <ColorManager />
        </div>
      </ShadcnScrollArea>
    </ShadcnDialogContent>
  </ShadcnDialog>
</template>

<script setup lang="ts">
defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const studio = useStudioStore();

const materials = computed(() => Object.values(studio.doc.materials).sort((a, b) => a.name.localeCompare(b.name)));
const firstColor = computed(() => Object.values(studio.doc.colors).sort((a, b) => a.name.localeCompare(b.name))[0]);
/** The kinds in use and the usual ones are only suggestions: a kind can be named freely. */
const kinds = computed(() => [...new Set([...materials.value.map((m) => m.kind), "Sperrholz", "Holz", "Acryl", "Metall", "Pappe", "Filz"])].sort());

/** A new material starts with the first color and 4 mm; the user changes it in the row that appears. */
const add = () =>
  firstColor.value ? studio.run([{ command: "material.create", args: { name: t("materials.newName"), kind: "Sperrholz", color: firstColor.value.id, defaultThickness: 4 } }]).catch(() => undefined) : undefined;
</script>
