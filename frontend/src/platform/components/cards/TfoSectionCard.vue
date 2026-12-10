<script setup lang="ts">
// TfoSectionCard — GLOBAL collapsible "section card" (the node-graph-card style):
// a TfoCard whose head is [icon] [chevron] caption (click to collapse), with an
// optional #actions cluster (badges/buttons) and a #title-extra slot for inline
// header chips. The body collapses via v-show.
//
//   <TfoSectionCard title="Resource Metrics" icon="carbon:ai-results"
//     v-model:collapsed="collapsed">
//     <template #actions><span class="section-badge badge-success">…</span></template>
//     <!-- body -->
//   </TfoSectionCard>
import { computed } from "vue";
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";

interface Props {
  title: string;
  /** Leading icon (bare name resolves as carbon). */
  icon?: string;
  /** Optional subtitle rendered under the caption. */
  subtitle?: string;
  /**
   * Colorful gradient icon tile (notifications-style). One of:
   * primary | info | success | warning | error | purple | pink | cyan | teal.
   * When set, the leading icon renders white inside a rounded gradient tile.
   * Omit for the plain (default) icon — keeps every existing consumer unchanged.
   */
  accent?: string;
  /** Collapsed state (v-model:collapsed). */
  collapsed?: boolean;
  /** Chevron icons for expanded / collapsed. */
  expandIcon?: string;
  collapseIcon?: string;
}
const props = withDefaults(defineProps<Props>(), {
  icon: "",
  subtitle: "",
  accent: "",
  collapsed: false,
  expandIcon: "carbon:chevron-down",
  collapseIcon: "carbon:chevron-right",
});

const emit = defineEmits<{ "update:collapsed": [value: boolean] }>();

const chevron = computed(() => (props.collapsed ? props.collapseIcon : props.expandIcon));
function toggle() {
  emit("update:collapsed", !props.collapsed);
}
</script>

<template>
  <TfoCard class="tfo-section-card">
    <template #title>
      <div class="tfo-section-card__title" @click="toggle">
        <!-- Colorful gradient icon tile when `accent` is set, else plain icon. -->
        <span
          v-if="icon && accent"
          class="tfo-section-card__icon-tile"
          :class="`is-accent-${accent}`"
        >
          <TfoIcon :icon="icon" :size="18" />
        </span>
        <TfoIcon
          v-else-if="icon"
          :icon="icon"
          class="tfo-section-card__icon"
        />
        <TfoIcon :icon="chevron" class="tfo-section-card__chevron" />
        <span class="tfo-section-card__heading">
          <span class="tfo-section-card__caption">{{ title }}</span>
          <span v-if="subtitle" class="tfo-section-card__subtitle">{{ subtitle }}</span>
        </span>
        <slot name="title-extra" />
      </div>
    </template>
    <template v-if="$slots.actions" #actions>
      <slot name="actions" />
    </template>

    <div v-show="!collapsed" class="tfo-section-card__body">
      <slot />
    </div>
  </TfoCard>
</template>

<style scoped src="@/platform/styles/components/_tfo-section-card.scss"></style>
