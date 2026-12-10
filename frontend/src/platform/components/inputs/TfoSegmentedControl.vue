<script setup lang="ts">
/* TfoSegmentedControl — pill segmented switch with icon + label options.
 * Design-system control for switching a small, mutually-exclusive set of views
 * (e.g. CPU / Memory / Storage). Active segment fills with --primary. */
import { TfoIcon } from "@/platform";

export interface TfoSegmentOption {
  value: string;
  label: string;
  icon?: string;
}

interface Props {
  options: TfoSegmentOption[];
  size?: "small" | "medium";
}

withDefaults(defineProps<Props>(), {
  size: "medium",
});

const model = defineModel<string>({ required: true });

function select(value: string) {
  if (model.value !== value) model.value = value;
}
</script>

<template>
  <div
    class="tfo-segmented"
    :class="`tfo-segmented--${size}`"
    role="tablist"
  >
    <button
      v-for="opt in options"
      :key="opt.value"
      type="button"
      role="tab"
      class="tfo-segmented__seg"
      :class="{ 'is-active': model === opt.value }"
      :aria-selected="model === opt.value"
      @click="select(opt.value)"
    >
      <TfoIcon
        v-if="opt.icon"
        :icon="opt.icon"
        class="tfo-segmented__icon"
      />
      <span class="tfo-segmented__label">{{ opt.label }}</span>
    </button>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-segmented-control.scss"></style>
