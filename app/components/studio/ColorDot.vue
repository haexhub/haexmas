<template>
  <!-- The color is data of the user (materials and variants), see DESIGN.md section 8. -->
  <span class="inline-block shrink-0 rounded-full border" :class="SIZES[size]" :style="swatchStyle(value, texture)" aria-hidden="true" />
</template>

<script setup lang="ts">
import { swatchStyle } from "~/lib/render/swatchStyle";

withDefaults(defineProps<{ value?: string | null; texture?: string | null; size?: "sm" | "md" | "lg" }>(), { value: null, texture: null, size: "md" });

const SIZES = { sm: "size-3", md: "size-4", lg: "size-5" } as const;
</script>
