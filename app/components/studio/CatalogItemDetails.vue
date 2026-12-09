<template>
  <section v-if="item" class="flex flex-col gap-4 p-4" data-testid="catalog-details">
    <div class="flex items-start gap-3">
      <div class="size-24 shrink-0 rounded-lg border bg-card p-2 text-foreground">
        <div class="size-full bg-current" :style="maskStyle" role="img" :aria-label="item.name" />
      </div>
      <div class="flex min-w-0 flex-1 flex-col gap-1">
        <UiInput v-model="name" :label="$t('builder.name')" @blur="rename" @keydown.enter.prevent="rename" />
        <p class="px-1 text-xs text-muted-foreground tabular-nums">
          {{ $t("catalog.size", { w: round(item.width), h: round(item.height) }) }} · {{ $t(`catalog.origins.${item.originKind}`) }} · {{ $t("catalog.revision", { n: item.revision }) }}
        </p>
      </div>
      <ShadcnAlertDialog>
        <ShadcnAlertDialogTrigger as-child>
          <UiButtonDelete :label="$t('catalog.delete')" />
        </ShadcnAlertDialogTrigger>
        <ShadcnAlertDialogContent>
          <ShadcnAlertDialogHeader>
            <ShadcnAlertDialogTitle>{{ $t("catalog.deleteTitle", { name: item.name }) }}</ShadcnAlertDialogTitle>
            <ShadcnAlertDialogDescription>{{ $t("catalog.deleteText") }}</ShadcnAlertDialogDescription>
          </ShadcnAlertDialogHeader>
          <ShadcnAlertDialogFooter>
            <ShadcnAlertDialogCancel>{{ $t("common.cancel") }}</ShadcnAlertDialogCancel>
            <ShadcnAlertDialogAction @click="remove">{{ $t("catalog.delete") }}</ShadcnAlertDialogAction>
          </ShadcnAlertDialogFooter>
        </ShadcnAlertDialogContent>
      </ShadcnAlertDialog>
    </div>

    <TagInput :model-value="tags" @update:model-value="setTags" />
    <VariantEditor :item-id="item.id" />
  </section>
</template>

<script setup lang="ts">
import { tagsOf, tagKey } from "~/lib/catalog/tags";
import { previewMask } from "~/lib/catalog/previewUrl";

const props = defineProps<{ itemId: string }>();
const emit = defineEmits<{ deleted: [] }>();
const studio = useStudioStore();

const item = computed(() => studio.doc.catalogItems[props.itemId]);
const tags = computed(() => tagsOf(studio.doc, props.itemId));
const name = ref(item.value?.name ?? "");
watch(() => item.value?.name, (v) => (name.value = v ?? ""));

const round = (n: number) => Math.round(n * 10) / 10;
const maskStyle = computed(() => {
  const mask = previewMask(item.value?.preview ?? "");
  return { maskImage: mask, WebkitMaskImage: mask, maskRepeat: "no-repeat", maskPosition: "center", maskSize: "contain", WebkitMaskSize: "contain" };
});

const quiet = (p: Promise<unknown>) => p.catch(() => undefined);

function rename(): void {
  const next = name.value.trim();
  if (next === "") name.value = item.value?.name ?? "";
  else if (next !== item.value?.name) void quiet(studio.run([{ command: "catalog.update_part", args: { id: props.itemId, name: next } }]));
}

function setTags(next: string[]): void {
  const have = new Set(tags.value.map((t) => tagKey(t)));
  const want = new Set(next.map((t) => tagKey(t)));
  const add = next.filter((t) => !have.has(tagKey(t)));
  const remove = tags.value.filter((t) => !want.has(tagKey(t)));
  const commands = [
    ...(add.length > 0 ? [{ command: "tag.add", args: { items: [props.itemId], tags: add } }] : []),
    ...(remove.length > 0 ? [{ command: "tag.remove", args: { items: [props.itemId], tags: remove } }] : []),
  ];
  if (commands.length > 0) void quiet(studio.run(commands));
}

async function remove(): Promise<void> {
  await quiet(studio.run([{ command: "catalog.delete_item", args: { id: props.itemId } }]));
  if (!studio.doc.catalogItems[props.itemId]) emit("deleted");
}
</script>
