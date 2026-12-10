<script setup lang="ts">
/**
 * MonitorsStatRow — MANDATORY 8-card KPI row for the AI Monitors page.
 * Presentational: renders exactly 8 TfoStatCards from real derived finding
 * counts (rounded count per the stat-panel standard).
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";

const { t } = useI18n();

const props = defineProps<{
  total: number;
  critical: number;
  warning: number;
  info: number;
  cost: number;
  latency: number;
  models: number;
  maxPct: number;
}>();

const cards = computed(() => [
  {
    label: t("aiObsMonitors.stats.total"),
    value: props.total,
    icon: "warning-hex",
    accent: "primary" as const,
    format: "number" as const,
  },
  {
    label: t("aiObsMonitors.stats.critical"),
    value: props.critical,
    icon: "warning-alt",
    accent: (props.critical > 0 ? "error" : "success") as "error" | "success",
    format: "number" as const,
  },
  {
    label: t("aiObsMonitors.stats.warning"),
    value: props.warning,
    icon: "warning",
    accent: (props.warning > 0 ? "warning" : "success") as "warning" | "success",
    format: "number" as const,
  },
  {
    label: t("aiObsMonitors.stats.info"),
    value: props.info,
    icon: "information",
    accent: "info" as const,
    format: "number" as const,
  },
  {
    label: t("aiObsMonitors.stats.cost"),
    value: props.cost,
    icon: "currency-dollar",
    accent: "success" as const,
    format: "number" as const,
  },
  {
    label: t("aiObsMonitors.stats.latency"),
    value: props.latency,
    icon: "time",
    accent: "info" as const,
    format: "number" as const,
  },
  {
    label: t("aiObsMonitors.stats.models"),
    value: props.models,
    icon: "machine-learning-model",
    accent: "primary" as const,
    format: "number" as const,
  },
  {
    label: t("aiObsMonitors.stats.maxPct"),
    value: `${props.maxPct.toFixed(1)}%`,
    icon: "chart-line",
    accent: "warning" as const,
  },
]);
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard v-for="(card, i) in cards" :key="i" v-bind="card" />
  </div>
</template>
