<template>
  <ShadcnPopover v-model:open="open">
    <ShadcnPopoverTrigger as-child>
      <ShadcnButton variant="outline" class="min-w-0 justify-start gap-2" :aria-label="label" data-testid="color-swatch">
        <!-- Colors are data of the user (materials and variants), see DESIGN.md section 8. -->
        <span class="size-4 shrink-0 rounded-full border" :style="{ backgroundColor: current?.value ?? 'transparent' }" />
        <span class="truncate">{{ current?.name ?? emptyLabel ?? $t('catalog.color') }}</span>
      </ShadcnButton>
    </ShadcnPopoverTrigger>
    <ShadcnPopoverContent class="flex w-72 flex-col gap-3">
      <ul class="flex max-h-48 flex-col gap-0.5 overflow-y-auto">
        <li v-if="emptyLabel !== undefined">
          <ShadcnButton variant="ghost" size="sm" class="w-full justify-start" @click="choose(null)">{{ emptyLabel }}</ShadcnButton>
        </li>
        <li v-for="c in colors" :key="c.id">
          <ShadcnButton variant="ghost" size="sm" class="w-full justify-start gap-2" :class="c.id === modelValue && 'bg-hover'" :data-color="c.id" @click="choose(c.id)">
            <span class="size-4 shrink-0 rounded-full border" :style="{ backgroundColor: c.value }" />
            <span class="truncate">{{ c.name }}</span>
          </ShadcnButton>
        </li>
      </ul>
      <form class="flex flex-col gap-2 border-t pt-3" @submit.prevent="create">
        <p class="text-xs font-semibold text-muted-foreground">{{ $t("colors.new") }}</p>
        <UiInput v-model="name" :label="$t('colors.name')" />
        <div class="flex items-center gap-2">
          <span class="size-8 shrink-0 rounded-md border" :style="{ backgroundColor: validValue ? value : 'transparent' }" />
          <UiInput v-model="value" :label="$t('colors.value')" :error="value !== '' && !validValue ? $t('colors.badValue') : undefined" />
        </div>
        <UiSelect v-model="transparency" :options="transparencyOptions" :label="$t('colors.transparency')" />
        <ShadcnButton type="submit" size="sm" :disabled="name.trim() === '' || !validValue">{{ $t("colors.create") }}</ShadcnButton>
      </form>
    </ShadcnPopoverContent>
  </ShadcnPopover>
</template>

<script setup lang="ts">
const props = defineProps<{
  modelValue: string | null;
  label?: string;
  /** Offer "no color of its own" with this text, for a variant that takes the color of its material. */
  emptyLabel?: string;
}>();
const emit = defineEmits<{ "update:modelValue": [id: string | null] }>();

const { t } = useI18n();
const studio = useStudioStore();
const open = ref(false);
const name = ref("");
const value = ref("#");
const transparency = ref("opaque");

const colors = computed(() => Object.values(studio.doc.colors).sort((a, b) => a.name.localeCompare(b.name)));
const current = computed(() => (props.modelValue ? studio.doc.colors[props.modelValue] : undefined));
const validValue = computed(() => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.value.trim()));
const transparencyOptions = computed(() => (["opaque", "translucent", "clear"] as const).map((v) => ({ value: v, label: t(`colors.${v}`) })));

function choose(id: string | null): void {
  emit("update:modelValue", id);
  open.value = false;
}

async function create(): Promise<void> {
  const out = await studio.run([{ command: "color.create", args: { name: name.value.trim(), value: value.value.trim(), transparency: transparency.value } }]).catch(() => undefined);
  if (!out) return;
  name.value = "";
  value.value = "#";
  choose(out.results[0]!.ids[0]!);
}
</script>
