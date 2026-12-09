<template>
  <div class="flex flex-col gap-3 rounded-lg border bg-card p-3" :data-variant-row="variant.id">
    <div class="flex items-center gap-2">
      <UiSelect :model-value="variant.materialId" :options="materialOptions" :label="$t('catalog.material')" class="flex-1" @update:model-value="(m) => m && update({ material: m })" />
      <ColorSwatch :model-value="variant.colorId" :label="$t('catalog.color')" :empty-label="$t('variants.colorOfMaterial')" @update:model-value="setColor" />
      <UiButtonDelete :label="$t('variants.delete')" @click="remove" />
    </div>

    <div class="flex flex-col gap-2">
      <ShadcnToggleGroup type="single" variant="outline" size="sm" :model-value="variant.sizeMode" class="justify-start" @update:model-value="setMode">
        <ShadcnToggleGroupItem value="free">{{ $t("variants.sizeFree") }}</ShadcnToggleGroupItem>
        <ShadcnToggleGroupItem value="fixed">{{ $t("variants.sizeFixed") }}</ShadcnToggleGroupItem>
      </ShadcnToggleGroup>
      <div v-if="variant.sizeMode === 'free'" class="grid grid-cols-4 gap-2">
        <UiInput v-model="minW" :label="$t('variants.minWidth')" inputmode="decimal" @blur="applyFree" />
        <UiInput v-model="minH" :label="$t('variants.minHeight')" inputmode="decimal" @blur="applyFree" />
        <UiInput v-model="maxW" :label="$t('variants.maxWidth')" inputmode="decimal" @blur="applyFree" />
        <UiInput v-model="maxH" :label="$t('variants.maxHeight')" inputmode="decimal" @blur="applyFree" />
      </div>
      <UiInput v-else v-model="fixed" :label="$t('variants.sizesList')" :error="sizeError" @blur="applyFixed" />
      <p v-if="freeError" class="px-1 text-xs text-destructive" role="alert">{{ freeError }}</p>
    </div>

    <div class="flex flex-col gap-2">
      <div class="flex items-center">
        <h3 class="flex-1 text-xs font-semibold text-muted-foreground">{{ $t("variants.sources") }}</h3>
        <ShadcnButton variant="ghost" size="sm" @click="addSource">{{ $t("variants.addSource") }}</ShadcnButton>
      </div>
      <p v-if="sources.length === 0" class="text-xs text-muted-foreground">{{ $t("variants.noSources") }}</p>
      <ul v-else class="flex flex-col gap-2">
        <li v-for="s in sources" :key="s.id" class="grid grid-cols-[1fr_6rem_5rem_auto] items-start gap-2" :data-source-row="s.id">
          <UiInput :model-value="s.name ?? ''" :label="$t('variants.shop')" @change="(e: Event) => updateSource(s.id, { name: (e.target as HTMLInputElement).value })" />
          <UiInput :model-value="priceText(s)" :label="$t('variants.price')" inputmode="decimal" @change="(e: Event) => setPrice(s, (e.target as HTMLInputElement).value)" />
          <UiInput :model-value="s.currency ?? ''" :label="$t('variants.currency')" @change="(e: Event) => setCurrency(s, (e.target as HTMLInputElement).value)" />
          <UiButtonDelete :label="$t('variants.deleteSource')" @click="run([{ command: 'source.delete', args: { id: s.id } }])" />
          <UiInput :model-value="s.url ?? ''" :label="$t('variants.url')" class="col-span-4" @change="(e: Event) => updateSource(s.id, { url: (e.target as HTMLInputElement).value })" />
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { toast } from "vue-sonner";
import { fromMinor } from "~/lib/catalog/price";
import { formatSizes, parseMm, parseSizes } from "~/lib/catalog/sizeText";
import type { CatalogVariant, VariantSource } from "~/lib/document/types";

const props = defineProps<{ variant: CatalogVariant }>();
const { t } = useI18n();
const studio = useStudioStore();
/** The store already shows a CommandError as a toast; a rejected edit leaves the row as it was. */
const run = (commands: Parameters<typeof studio.run>[0]) => studio.run(commands).catch(() => undefined);

const materialOptions = computed(() => Object.values(studio.doc.materials).map((m) => ({ value: m.id, label: m.name })).sort((a, b) => a.label.localeCompare(b.label)));
const sources = computed(() => Object.values(studio.doc.variantSources).filter((s) => s.variantId === props.variant.id).sort((a, b) => a.position - b.position));

const cell = (n: number | null) => (n === null ? "" : String(n));
const minW = ref(cell(props.variant.sizeMinW));
const minH = ref(cell(props.variant.sizeMinH));
const maxW = ref(cell(props.variant.sizeMaxW));
const maxH = ref(cell(props.variant.sizeMaxH));
const fixed = ref(formatSizes(props.variant.sizes));
const sizeError = ref<string | undefined>();
const freeError = ref<string | undefined>();

const update = (args: Record<string, unknown>) => run([{ command: "variant.update", args: { id: props.variant.id, ...args } }]);
const setColor = (id: string | null) => update(id === null ? { clearColor: true } : { color: id });
const remove = () => run([{ command: "variant.delete", args: { id: props.variant.id } }]);

function setMode(mode: unknown): void {
  if (mode !== "free" && mode !== "fixed") return;
  if (mode === props.variant.sizeMode) return;
  // Fixed needs at least one size; start from the first one the part has or a placeholder to edit.
  if (mode === "fixed") {
    update({ size: { mode: "fixed", sizes: props.variant.sizes.length > 0 ? props.variant.sizes : [[50, 50]] } });
    fixed.value = formatSizes(props.variant.sizes.length > 0 ? props.variant.sizes : [[50, 50]]);
  } else update({ size: { mode: "free" } });
}

function applyFree(): void {
  const parts = [minW.value, minH.value, maxW.value, maxH.value].map(parseMm);
  if (parts.includes("bad")) {
    freeError.value = t("variants.badNumber");
    return;
  }
  const [a, b, c, d] = parts as (number | null)[];
  if ((a === null) !== (b === null) || (c === null) !== (d === null)) {
    freeError.value = t("variants.bothOrNone");
    return;
  }
  freeError.value = undefined;
  update({ size: { mode: "free", ...(a !== null ? { min: { width: a, height: b } } : {}), ...(c !== null ? { max: { width: c, height: d } } : {}) } });
}

function applyFixed(): void {
  const { sizes, bad } = parseSizes(fixed.value);
  if (bad !== undefined || sizes.length === 0) {
    sizeError.value = bad !== undefined ? t("variants.badSize", { text: bad }) : t("variants.needSize");
    return;
  }
  sizeError.value = undefined;
  update({ size: { mode: "fixed", sizes } });
}

const addSource = () => run([{ command: "source.add", args: { variant: props.variant.id, name: t("variants.newShop") } }]);
const updateSource = (id: string, args: Record<string, unknown>) => run([{ command: "source.update", args: { id, ...args } }]);
const priceText = (s: VariantSource): string => (s.priceMinor === null || s.currency === null ? "" : String(fromMinor(s.priceMinor, s.currency)));

function setPrice(s: VariantSource, text: string): void {
  const trimmed = text.trim().replace(",", ".");
  if (trimmed === "") {
    void updateSource(s.id, { clearPrice: true });
    return;
  }
  const amount = Number(trimmed);
  if (!Number.isFinite(amount) || amount < 0) return void toast.error(t("variants.badNumber"));
  void updateSource(s.id, { price: { amount, currency: s.currency ?? "EUR" } });
}

function setCurrency(s: VariantSource, text: string): void {
  const code = text.trim().toUpperCase();
  if (code === "" || s.priceMinor === null) return;
  void updateSource(s.id, { price: { amount: fromMinor(s.priceMinor, s.currency ?? "EUR"), currency: code } });
}
</script>
