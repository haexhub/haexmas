<template>
  <ShadcnDialog :open="open" @update:open="(v: boolean) => !v && emit('close')">
    <ShadcnDialogContent class="max-w-lg" data-testid="shape-builder">
      <ShadcnDialogHeader>
        <ShadcnDialogTitle>{{ svg ? $t("builder.titleImport") : $t("builder.title") }}</ShadcnDialogTitle>
        <ShadcnDialogDescription>{{ svg ? $t("builder.hintImport") : $t("builder.hint") }}</ShadcnDialogDescription>
      </ShadcnDialogHeader>

      <form class="flex flex-col gap-3" @submit.prevent="submit">
        <UiInput v-model="name" :label="$t('builder.name')" />

        <template v-if="!svg">
          <ShadcnToggleGroup type="single" variant="outline" size="sm" :model-value="kind" class="justify-start" @update:model-value="(v: unknown) => typeof v === 'string' && (kind = v as Kind)">
            <ShadcnToggleGroupItem v-for="k in kinds" :key="k" :value="k">{{ $t(`builder.kinds.${k}`) }}</ShadcnToggleGroupItem>
          </ShadcnToggleGroup>

          <div v-if="kind !== 'points'" class="grid grid-cols-3 gap-x-3 gap-y-4">
            <UiInput v-model="width" :label="$t('builder.width')" inputmode="decimal" />
            <UiInput v-model="height" :label="$t('builder.height')" inputmode="decimal" />
            <UiInput v-if="kind === 'polygon'" v-model="sides" :label="$t('builder.sides')" inputmode="numeric" />
          </div>
          <div v-else class="flex flex-col gap-4">
            <svg
              ref="board"
              :viewBox="`0 0 ${SIZE} ${SIZE}`"
              class="aspect-square w-full cursor-crosshair rounded-md border bg-muted/30 text-foreground"
              role="img"
              :aria-label="$t('builder.board')"
              data-testid="point-board"
              @click="addPoint"
            >
              <polygon v-if="points.length > 2" :points="polyline" class="fill-primary/20 stroke-primary" stroke-width="1.5" />
              <polyline v-else-if="points.length > 1" :points="polyline" class="fill-none stroke-primary" stroke-width="1.5" />
              <circle v-for="(p, i) in drawn" :key="i" :cx="p[0]" :cy="p[1]" r="3" class="fill-primary" />
            </svg>
            <div class="flex items-center gap-2">
              <UiInput v-model="boardSize" :label="$t('builder.boardSize')" inputmode="decimal" class="w-40" />
              <p class="flex-1 text-xs text-muted-foreground">{{ $t("builder.points", { n: points.length }) }}</p>
              <ShadcnButton type="button" variant="ghost" size="sm" :disabled="points.length === 0" @click="points.pop()">{{ $t("builder.removeLast") }}</ShadcnButton>
            </div>
          </div>
        </template>

        <div class="flex flex-col gap-4">
          <h3 class="text-xs font-semibold text-muted-foreground">{{ $t("builder.firstVariant") }}</h3>
          <div class="grid grid-cols-2 gap-x-3 gap-y-4">
            <UiSelect v-model="material" :options="materialOptions" :label="$t('catalog.material')" />
            <ColorSwatch v-model="color" :label="$t('catalog.color')" :empty-label="$t('variants.colorOfMaterial')" class="self-end" />
          </div>
        </div>
        <TagInput v-model="tags" :placeholder="$t('builder.tags')" />

        <p v-if="error" class="text-xs text-destructive" role="alert">{{ error }}</p>
        <ShadcnDialogFooter>
          <ShadcnButton type="button" variant="ghost" @click="emit('close')">{{ $t("common.cancel") }}</ShadcnButton>
          <ShadcnButton type="submit" :disabled="busy">{{ $t("builder.create") }}</ShadcnButton>
        </ShadcnDialogFooter>
      </form>
    </ShadcnDialogContent>
  </ShadcnDialog>
</template>

<script setup lang="ts">
import { CommandError } from "~/lib/commands/errors";
import type { SvgImport } from "~/composables/useSvgDrop";

type Kind = "rect" | "ellipse" | "polygon" | "points";
const kinds: Kind[] = ["rect", "ellipse", "polygon", "points"];
const SIZE = 300;

const props = defineProps<{ open: boolean; svg?: SvgImport | null }>();
const emit = defineEmits<{ close: []; created: [itemId: string] }>();

const { t } = useI18n();
const studio = useStudioStore();

const name = ref("");
const kind = ref<Kind>("rect");
const width = ref("50");
const height = ref("50");
const sides = ref("6");
const boardSize = ref("100");
const points = ref<[number, number][]>([]);
const material = ref("");
const color = ref<string | null>(null);
const tags = ref<string[]>([]);
const error = ref<string | undefined>();
const busy = ref(false);
const board = ref<SVGSVGElement | null>(null);

const materialOptions = computed(() => Object.values(studio.doc.materials).map((m) => ({ value: m.id, label: m.name })).sort((a, b) => a.label.localeCompare(b.label)));
// Points are kept in board units (0..SIZE, y down) and converted to mm with y up on submit.
const drawn = computed(() => points.value);
const polyline = computed(() => points.value.map((p) => p.join(",")).join(" "));

watch(
  () => [props.open, props.svg] as const,
  ([open, svg]) => {
    if (!open) return;
    name.value = svg?.name ?? "";
    error.value = undefined;
    points.value = [];
    if (!material.value) material.value = materialOptions.value[0]?.value ?? "";
  },
  { immediate: true },
);

function addPoint(event: MouseEvent): void {
  const rect = board.value?.getBoundingClientRect();
  if (!rect) return;
  const x = ((event.clientX - rect.left) / rect.width) * SIZE;
  const y = ((event.clientY - rect.top) / rect.height) * SIZE;
  points.value.push([Math.round(x), Math.round(y)]);
}

const number = (text: string): number => Number(text.trim().replace(",", "."));

function contourArgs(): Record<string, unknown> {
  if (props.svg) return { svg: props.svg.text };
  if (kind.value === "points") {
    const size = number(boardSize.value);
    if (!(size > 0)) throw new Error(t("variants.badNumber"));
    if (points.value.length < 3) throw new Error(t("builder.needPoints"));
    const scale = size / SIZE;
    return { polygon: points.value.map(([x, y]) => [x * scale, (SIZE - y) * scale]) };
  }
  const w = number(width.value);
  const h = number(height.value);
  if (!(w > 0) || !(h > 0)) throw new Error(t("variants.badNumber"));
  if (kind.value === "polygon") {
    const n = number(sides.value);
    if (!Number.isInteger(n) || n < 3) throw new Error(t("builder.badSides"));
    return { shape: { kind: "polygon", width: w, height: h, sides: n } };
  }
  return { shape: { kind: kind.value, width: w, height: h } };
}

async function submit(): Promise<void> {
  error.value = undefined;
  if (name.value.trim() === "") return void (error.value = t("builder.needName"));
  if (!material.value) return void (error.value = t("builder.needMaterial"));
  busy.value = true;
  try {
    const out = await studio.run([
      {
        command: "catalog.create_part",
        args: {
          name: name.value.trim(),
          ...(tags.value.length > 0 ? { tags: tags.value } : {}),
          ...contourArgs(),
          origin: { kind: props.svg ? "import" : "hand" },
          variant: { material: material.value, ...(color.value ? { color: color.value } : {}) },
        },
      },
    ]);
    emit("created", out.results[0]!.ids[0]!);
    emit("close");
  } catch (e) {
    // The store already toasts a CommandError; input mistakes of the form stay next to the form.
    if (!(e instanceof CommandError)) error.value = e instanceof Error ? e.message : String(e);
  } finally {
    busy.value = false;
  }
}
</script>
