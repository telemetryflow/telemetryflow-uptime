<script setup lang="ts">
// TfoFilterPanel — GLOBAL filter panel: a collapsible TfoFilterSection with a
// filtered/total count badge + Apply/Refresh actions in the header, an optional
// "Showing: …" applied-filters row, and a default slot for the domain filter
// fields (laid out with the shared .filter-row / .filter-item / .filter-label /
// .filter-select classes from section-styles). Packages the Agent Monitoring
// filter so Infrastructure, Kubernetes, etc. reuse the exact same design.
//
//   <TfoFilterPanel :filtered-count="n" :total-count="m" :applied-labels="labels"
//     @apply="applyFilters" @reset="resetFilters">
//     <div class="filter-row">
//       <div class="filter-item"><label class="filter-label">…</label> <NInput class="filter-select" …/></div>
//       …
//     </div>
//   </TfoFilterPanel>
import { NButton } from "naive-ui";
import TfoFilterSection from "@/platform/components/filters/TfoFilterSection.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";

interface Props {
  title?: string;
  icon?: string;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  /** Count badge — filtered / total. */
  filteredCount?: number;
  totalCount?: number;
  /** Applied-filter chips shown in the "Showing:" row. */
  appliedLabels?: string[];
  showActions?: boolean;
  applyLabel?: string;
  refreshLabel?: string;
}
const props = withDefaults(defineProps<Props>(), {
  title: "Filter",
  icon: "filter",
  collapsible: true,
  defaultCollapsed: false,
  filteredCount: 0,
  totalCount: 0,
  appliedLabels: () => [],
  showActions: true,
  applyLabel: "Apply",
  refreshLabel: "Refresh",
});

const emit = defineEmits<{ apply: []; reset: [] }>();

const BADGE_VARIANTS = ["info", "success", "warning", "error", "new"] as const;
</script>

<template>
  <TfoFilterSection
    :title="title"
    :icon="icon"
    :collapsible="collapsible"
    :default-collapsed="defaultCollapsed"
  >
    <template #actions>
      <TfoBadge :variant="filteredCount > 0 ? 'success' : 'error'">
        <span class="badge-number">{{ filteredCount }}</span> / {{ totalCount }}
      </TfoBadge>
      <slot name="actions-extra" />
      <div v-if="showActions" class="filter-buttons">
        <NButton type="primary" size="small" @click="emit('apply')">
          <template #icon><TfoIcon icon="carbon:checkmark" /></template>
          {{ applyLabel }}
        </NButton>
        <NButton ghost size="small" class="filter-btn-ghost" @click="emit('reset')">
          <template #icon><TfoIcon icon="carbon:restart" /></template>
          {{ refreshLabel }}
        </NButton>
      </div>
    </template>

    <div v-if="appliedLabels.length" class="current-filter-status">
      <span class="filter-status-label">Showing:</span>
      <TfoBadge
        v-for="(label, idx) in appliedLabels"
        :key="idx"
        :variant="BADGE_VARIANTS[idx % BADGE_VARIANTS.length]"
      >
        {{ label }}
      </TfoBadge>
    </div>

    <slot />
  </TfoFilterSection>
</template>

<style scoped src="@/platform/styles/components/_tfo-filter-panel.scss"></style>
