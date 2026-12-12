<template>
  <ShadcnButton :variant="compact ? 'ghost' : 'outline'" :size="compact ? 'sm' : 'default'" v-bind="$attrs" class="min-w-0 justify-start gap-2" :aria-label="label" data-testid="color-swatch" @click="open = true">
    <Pipette v-if="compact && !current" class="size-4" aria-hidden="true" />
    <ColorDot v-else :value="current?.value" :texture="current?.texture" />
    <span class="truncate">{{ current?.name ?? placeholder ?? emptyLabel ?? $t('catalog.color') }}</span>
  </ShadcnButton>
  <UiDrawerModal v-model:open="open" :title="$t('colors.choose')" content-class="max-w-md" data-testid="color-picker">
    <template #content>
      <div class="flex flex-col gap-4 px-1 pb-1">
        <ul class="flex flex-col gap-0.5">
          <li v-if="emptyLabel !== undefined">
            <ShadcnButton variant="ghost" size="sm" class="w-full justify-start" @click="choose(null)">{{ emptyLabel }}</ShadcnButton>
          </li>
          <li v-for="c in colors" :key="c.id">
            <ShadcnButton variant="ghost" size="sm" class="w-full justify-start gap-2" :class="c.id === modelValue && 'bg-hover'" :data-color="c.id" @click="choose(c.id)">
              <ColorDot :value="c.value" :texture="c.texture" />
              <span class="truncate">{{ c.name }}</span>
            </ShadcnButton>
          </li>
        </ul>
        <form class="flex flex-col gap-4 border-t pt-4" @submit.prevent="create">
          <p class="text-xs font-semibold text-muted-foreground">{{ $t("colors.new") }}</p>
          <UiInput v-model="name" :label="$t('colors.name')" />
          <div class="flex items-start gap-3">
            <span class="size-8 shrink-0 rounded-md border" :style="swatchStyle(validValue ? value : null, texture)" aria-hidden="true" />
            <UiInput v-model="value" :label="$t('colors.value')" :error="value !== '' && !validValue ? $t('colors.badValue') : undefined" />
          </div>
          <UiSelect v-model="transparency" :options="transparencyOptions" :label="$t('colors.transparency')" />
          <TexturePicker v-model="texture" :color="validValue ? value.trim() : null" />
          <ShadcnButton type="submit" size="sm" :disabled="name.trim() === '' || !validValue">{{ $t("colors.create") }}</ShadcnButton>
        </form>
      </div>
    </template>
  </UiDrawerModal>
</template>

<script setup lang="ts">
import { Pipette } from "@lucide/vue";
import { swatchStyle } from "~/lib/render/swatchStyle";

/** The root is a button and a modal; the caller's class and attributes belong on the button. */
defineOptions({ inheritAttrs: false });
const props = defineProps<{
  modelValue: string | null;
  label?: string;
  /** Offer "no color of its own" with this text, for a variant that takes the color of its material. */
  emptyLabel?: string;
  /** A small ghost button, for an "add" action beside a heading. */
  compact?: boolean;
  /** Text of the button while no color is chosen. */
  placeholder?: string;
}>();
const emit = defineEmits<{ "update:modelValue": [id: string | null] }>();

const { t } = useI18n();
const studio = useStudioStore();
const open = ref(false);
const name = ref("");
const value = ref("#");
const transparency = ref("opaque");
const texture = ref<string | null>(null);

const colors = computed(() => Object.values(studio.doc.colors).sort((a, b) => a.name.localeCompare(b.name)));
const current = computed(() => (props.modelValue ? studio.doc.colors[props.modelValue] : undefined));
const validValue = computed(() => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.value.trim()));
const transparencyOptions = computed(() => (["opaque", "translucent", "clear"] as const).map((v) => ({ value: v, label: t(`colors.${v}`) })));

function choose(id: string | null): void {
  emit("update:modelValue", id);
  open.value = false;
}

async function create(): Promise<void> {
  const out = await studio.run([{ command: "color.create", args: { name: name.value.trim(), value: value.value.trim(), transparency: transparency.value, ...(texture.value ? { texture: texture.value } : {}) } }]).catch(() => undefined);
  if (!out) return;
  name.value = "";
  value.value = "#";
  texture.value = null;
  choose(out.results[0]!.ids[0]!);
}
</script>
