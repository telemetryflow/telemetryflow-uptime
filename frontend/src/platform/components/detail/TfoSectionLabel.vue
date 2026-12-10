<script setup lang="ts">
// TfoSectionLabel — the SINGLE standard section header for detail Right-Panels.
// Unifies every right-panel section heading (previously `tfo-history__head`,
// ad-hoc `.section-label` divs, …) on ONE reusable component matching the
// TfoRawJsonSection / TfoKeyValueColor header: a primary-colored icon + an
// uppercase, letter-spaced label on a tinted bar, with an optional count pill
// and an optional right-aligned actions slot. Fully light + dark aware.
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";

withDefaults(
  defineProps<{
    /** Section title (already i18n-resolved). */
    label: string;
    /** Leading icon — bare name resolves as carbon. */
    icon?: string;
    /** Optional count pill on the right (e.g. number of rows / events). */
    count?: number | string;
  }>(),
  { icon: "" },
);
</script>

<template>
  <div class="tfo-section-label">
    <TfoIcon
      v-if="icon"
      :icon="icon"
      :size="14"
      class="tfo-section-label__icon"
    />
    <span class="tfo-section-label__text">{{ label }}</span>
    <span
      v-if="count !== undefined && count !== ''"
      class="tfo-section-label__count"
    >{{ count }}</span>
    <span
      v-if="$slots.actions"
      class="tfo-section-label__actions"
    ><slot name="actions" /></span>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-section-label.scss"></style>
