<template>
  <ShadcnDialog :open="open" @update:open="(v: boolean) => !v && emit('close')">
    <ShadcnDialogContent class="max-w-2xl" data-testid="object-composer">
      <ShadcnDialogHeader>
        <ShadcnDialogTitle>{{ $t("composer.title") }}</ShadcnDialogTitle>
        <ShadcnDialogDescription>{{ $t("composer.hint") }}</ShadcnDialogDescription>
      </ShadcnDialogHeader>
      <ShadcnScrollArea class="max-h-[60vh]">
        <div class="flex flex-col gap-3 pr-3">
          <UiInput v-model="name" :label="$t('builder.name')" />
          <TagInput v-model="tags" />
          <section class="flex flex-col gap-4">
            <div class="flex items-center">
              <h3 class="flex-1 text-sm font-semibold">{{ $t("composer.members") }}</h3>
              <ShadcnButton size="sm" variant="secondary" data-testid="composer-add" @click="addMember">{{ $t("composer.add") }}</ShadcnButton>
            </div>
            <p v-if="itemOptions.length === 0" class="text-sm text-muted-foreground">{{ $t("composer.noParts") }}</p>
            <div v-for="(m, index) in members" :key="m.key" class="flex flex-col gap-4 rounded-lg border bg-card p-3" :data-member="index">
              <div class="flex items-start gap-3">
                <UiSelect :model-value="m.item" :options="itemOptions" :label="$t('composer.part')" class="flex-1" @update:model-value="(v) => v && pick(m, v)" />
                <UiSelect v-if="variantsOf(m.item).length > 1" :model-value="m.variant" :options="variantsOf(m.item)" :label="$t('property.variant')" class="flex-1" @update:model-value="(v) => v && setVariant(m, v)" />
                <UiSelect v-if="colorsOf(m.variant).length > 1" v-model="m.color" :options="colorsOf(m.variant)" :label="$t('composer.color')" class="flex-1" />
                <UiButtonDelete :label="$t('composer.remove')" class="mt-5" @click="members.splice(index, 1)" />
              </div>
              <div class="grid grid-cols-3 gap-x-3 gap-y-4">
                <NumberInput :model-value="m.dx" :label="$t('composer.dx')" @commit="(n: number) => (m.dx = n)" />
                <NumberInput :model-value="m.dy" :label="$t('composer.dy')" @commit="(n: number) => (m.dy = n)" />
                <NumberInput :model-value="m.layerOffset" :label="$t('composer.layerOffset')" :decimals="0" @commit="(n: number) => (m.layerOffset = Math.round(n))" />
              </div>
            </div>
            <p class="text-xs text-muted-foreground">{{ $t("composer.positionHint") }}</p>
          </section>
        </div>
      </ShadcnScrollArea>
      <ShadcnDialogFooter>
        <ShadcnButton variant="ghost" @click="emit('close')">{{ $t("common.cancel") }}</ShadcnButton>
        <ShadcnButton :disabled="busy || !ready" data-testid="composer-create" @click="create">{{ $t("composer.create") }}</ShadcnButton>
      </ShadcnDialogFooter>
    </ShadcnDialogContent>
  </ShadcnDialog>
</template>

<script setup lang="ts">
import { variantColors } from "~/lib/catalog/variantColors";
import { variantLabel } from "~/lib/catalog/variantLabel";

const props = defineProps<{ open: boolean; start?: string | null }>();
const emit = defineEmits<{ close: []; created: [id: string] }>();
const studio = useStudioStore();
const { t } = useI18n();

interface Member {
  key: number;
  item: string;
  variant: string;
  /** Id of the color of the variant; the first one until another is chosen. */
  color: string;
  dx: number;
  dy: number;
  layerOffset: number;
}

let counter = 0;
const name = ref("");
const tags = ref<string[]>([]);
const members = ref<Member[]>([]);
const busy = ref(false);

const variantsOf = (itemId: string) =>
  Object.values(studio.doc.catalogVariants)
    .filter((v) => v.itemId === itemId)
    .sort((a, b) => a.position - b.position)
    .map((v) => ({ value: v.id, label: variantLabel(studio.doc, v, (n) => t("variants.colorsCount", { n })) }));

const colorsOf = (variantId: string) => {
  const v = studio.doc.catalogVariants[variantId];
  return v ? variantColors(studio.doc, v).map((c) => ({ value: c.id, label: c.name })) : [];
};

/** Only parts that have a variant can be a member; objects do not contain objects. */
const itemOptions = computed(() =>
  Object.values(studio.doc.catalogItems)
    .filter((i) => i.itemKind === "part" && variantsOf(i.id).length > 0)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((i) => ({ value: i.id, label: i.name })),
);

function member(item: string): Member {
  const variant = variantsOf(item)[0]?.value ?? "";
  return { key: counter++, item, variant, color: colorsOf(variant)[0]?.value ?? "", dx: 0, dy: 0, layerOffset: 0 };
}

const addMember = () => members.value.push(member(itemOptions.value[0]?.value ?? ""));
function pick(m: Member, item: string): void {
  m.item = item;
  setVariant(m, variantsOf(item)[0]?.value ?? "");
}
/** A new variant starts in its first color: the one before may not be offered there. */
function setVariant(m: Member, variant: string): void {
  m.variant = variant;
  m.color = colorsOf(variant)[0]?.value ?? "";
}

const ready = computed(() => name.value.trim() !== "" && members.value.length >= 2 && members.value.every((m) => m.item !== "" && m.variant !== ""));

// Opens with two members, the first one the part picked in the catalog.
watch(
  () => props.open,
  (open) => {
    if (!open) return;
    name.value = "";
    tags.value = [];
    const first = props.start && itemOptions.value.some((o) => o.value === props.start) ? props.start : (itemOptions.value[0]?.value ?? "");
    members.value = [member(first), member(itemOptions.value[0]?.value ?? "")];
  },
  { immediate: true },
);

async function create(): Promise<void> {
  busy.value = true;
  try {
    const out = await studio.run([
      {
        command: "catalog.create_object",
        args: {
          name: name.value.trim(),
          ...(tags.value.length > 0 ? { tags: tags.value } : {}),
          members: members.value.map((m) => ({ item: m.item, variant: m.variant, ...(m.color ? { color: m.color } : {}), dx: m.dx, dy: m.dy, layerOffset: m.layerOffset })),
        },
      },
    ]);
    emit("created", out.results[0]!.ids[0]!);
    emit("close");
  } catch {
    // The reason is a toast already; the dialog stays open.
  } finally {
    busy.value = false;
  }
}
</script>
