<template>
  <div class="size-full">
    <div v-if="state === 'loading'" class="flex size-full flex-col gap-3 p-6"><ShadcnSkeleton class="h-8 w-48" /><ShadcnSkeleton class="h-full w-full" /></div>
    <p v-else-if="state === 'missing'" class="p-6 text-sm text-muted-foreground">{{ $t("editor.notFound") }}</p>
    <StudioCanvas v-else :project-id="id" @drop="onDrop" />
    <VariantPicker />
  </div>
</template>

<script setup lang="ts">
import { until } from "@vueuse/core";

definePageMeta({ layout: "editor" });

const route = useRoute();
const studio = useStudioStore();
const id = computed(() => String(route.params.id));
const state = ref<"loading" | "ready" | "missing">("loading");

async function open(): Promise<void> {
  state.value = "loading";
  await until(() => studio.phase).toBe("ready");
  state.value = (await studio.openProject(id.value)) ? "ready" : "missing";
}

watch(id, open, { immediate: true });
onBeforeUnmount(() => studio.closeProject(id.value));

const placing = usePlaceFromCatalog();
const onDrop = ({ itemId, x, y }: { itemId: string; x: number; y: number }) => placing.place(id.value, itemId, { x, y });
</script>
