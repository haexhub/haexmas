<template>
  <ShadcnDialog :open="open" @update:open="(v: boolean) => !v && emit('close')">
    <ShadcnDialogContent class="max-w-lg" data-testid="replace-dialog">
      <ShadcnDialogHeader>
        <ShadcnDialogTitle>{{ $t("property.replaceTitle") }}</ShadcnDialogTitle>
        <ShadcnDialogDescription>{{ $t("property.replaceHint") }}</ShadcnDialogDescription>
      </ShadcnDialogHeader>
      <UiInput v-model="query" :label="$t('catalog.search')" clearable />
      <ShadcnScrollArea class="max-h-72">
        <p v-if="items.length === 0" class="p-2 text-sm text-muted-foreground">{{ $t("catalog.noMatch") }}</p>
        <ul v-else class="flex flex-col gap-1">
          <li v-for="item in items" :key="item.id" class="flex items-center gap-2 rounded-md border p-2">
            <span class="min-w-0 flex-1 truncate text-sm">{{ item.name }}</span>
            <ShadcnButton v-for="v in item.variants" :key="v.id" size="sm" variant="secondary" :data-replace="`${item.id}:${v.id}`" @click="pick(item.id, v.id)">
              {{ v.material?.name ?? "" }}<template v-if="v.colors.length > 0"> · {{ v.colors.map((c) => c.name).join(", ") }}</template>
            </ShadcnButton>
          </li>
        </ul>
      </ShadcnScrollArea>
    </ShadcnDialogContent>
  </ShadcnDialog>
</template>

<script setup lang="ts">
import { searchCatalog } from "~/lib/catalog/search";

defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: []; pick: [itemId: string, variantId: string] }>();
const studio = useStudioStore();
const query = ref("");

const items = computed(() => searchCatalog(studio.doc, { query: query.value.trim() || undefined, limit: 20 }).items.filter((i) => i.kind === "part" && i.variants.length > 0));
const pick = (itemId: string, variantId: string) => emit("pick", itemId, variantId);
</script>
