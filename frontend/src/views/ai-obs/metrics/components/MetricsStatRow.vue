<script setup lang="ts">
/**
 * MetricsStatRow — MANDATORY 8-card KPI row for the LLM Metrics Dashboard.
 * Presentational: receives real derived totals + model rollups and renders
 * exactly 8 TfoStatCards (rounded count per the stat-panel standard).
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";

const { t } = useI18n();

const props = defineProps<{
  traceCount: number;
  p95LatencyMs: number;
  costUsd: number;
  totalTokens: number;
  llmErrorRate: number; // percent
  toolErrorRate: number; // percent
  modelCount: number;
  topCostModel: string;
}>();

const cards = computed(() => [
  {
    label: t("aiObsMetrics.stats.totalTraces"),
    value: props.traceCount,
    icon: "flow",
    accent: "primary" as const,
    format: "compact" as const,
  },
  {
    label: t("aiObsMetrics.stats.p95Latency"),
    value: props.p95LatencyMs,
    icon: "time",
    accent: "info" as const,
    format: "ms" as const,
  },
  {
    label: t("aiObsMetrics.stats.totalCost"),
    value: `$${props.costUsd.toFixed(2)}`,
    icon: "currency-dollar",
    accent: "success" as const,
  },
  {
    label: t("aiObsMetrics.stats.totalTokens"),
    value: props.totalTokens,
    icon: "chart-histogram",
    accent: "info" as const,
    format: "compact" as const,
  },
  {
    label: t("aiObsMetrics.stats.llmErrorRate"),
    value: `${props.llmErrorRate.toFixed(1)}%`,
    icon: "warning-alt",
    accent: (props.llmErrorRate > 5 ? "error" : "warning") as "error" | "warning",
  },
  {
    label: t("aiObsMetrics.stats.toolErrorRate"),
    value: `${props.toolErrorRate.toFixed(1)}%`,
    icon: "tools",
    accent: (props.toolErrorRate > 5 ? "error" : "warning") as "error" | "warning",
  },
  {
    label: t("aiObsMetrics.stats.modelCount"),
    value: props.modelCount,
    icon: "machine-learning-model",
    accent: "primary" as const,
    format: "number" as const,
  },
  {
    label: t("aiObsMetrics.stats.topCostModel"),
    value: props.topCostModel,
    icon: "trophy",
    accent: "warning" as const,
  },
]);
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard v-for="(card, i) in cards" :key="i" v-bind="card" />
  </div>
</template>
