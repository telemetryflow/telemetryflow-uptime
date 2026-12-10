<script setup lang="ts">
/**
 * RumErrorsStatRow — MANDATORY 8-card KPI row for the RUM Errors page. Values are
 * derived from the real /timeseries + /errors + /overview responses; window
 * totals (errors, peak/avg per interval, rate) are accurate, group-derived KPIs
 * (types, top group, affected sessions) reflect the loaded page.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";

const { t } = useI18n();

const props = defineProps<{
  totalErrors: number;
  errorGroups: number;
  affectedSessions: number;
  errorRate: number;
  distinctTypes: number;
  topGroupCount: number;
  peakPerInterval: number;
  avgPerInterval: number;
}>();

const cards = computed(() => [
  {
    label: t("rum.errors.stats.totalErrors"),
    value: props.totalErrors,
    icon: "warning-alt",
    accent: "error" as const,
    format: "compact" as const,
  },
  {
    label: t("rum.errors.stats.errorGroups"),
    value: props.errorGroups,
    icon: "fingerprint-recognition",
    accent: "warning" as const,
    format: "compact" as const,
  },
  {
    label: t("rum.errors.stats.affectedSessions"),
    value: props.affectedSessions,
    icon: "user-multiple",
    accent: "warning" as const,
    format: "compact" as const,
  },
  {
    label: t("rum.errors.stats.errorRate"),
    value: `${props.errorRate.toFixed(1)}%`,
    icon: "percentage",
    accent: (props.errorRate > 5 ? "error" : "warning") as "error" | "warning",
  },
  {
    label: t("rum.errors.stats.distinctTypes"),
    value: props.distinctTypes,
    icon: "categories",
    accent: "info" as const,
  },
  {
    label: t("rum.errors.stats.topGroup"),
    value: props.topGroupCount,
    icon: "chart-column",
    accent: "error" as const,
    format: "compact" as const,
  },
  {
    label: t("rum.errors.stats.peakInterval"),
    value: props.peakPerInterval,
    icon: "chart-maximum",
    accent: "warning" as const,
    format: "compact" as const,
  },
  {
    label: t("rum.errors.stats.avgInterval"),
    value: props.avgPerInterval,
    icon: "chart-average",
    accent: "info" as const,
    format: "compact" as const,
  },
]);
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard v-for="(card, i) in cards" :key="i" v-bind="card" />
  </div>
</template>
