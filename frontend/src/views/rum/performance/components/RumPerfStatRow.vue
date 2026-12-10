<script setup lang="ts">
/**
 * RumPerfStatRow — MANDATORY 8-card KPI row for the RUM Performance page.
 * Presentational: values are averaged percentile roll-ups over the fetched
 * timeseries buckets (RumPerfSummary), grounded in real data.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";
import type { RumPerfSummary } from "../useRumPerformanceData";

const { t } = useI18n();

const props = defineProps<{
  summary: RumPerfSummary;
}>();

const cards = computed(() => [
  {
    label: t("rum.perf.stats.p75Lcp"),
    value: props.summary.p75LcpMs,
    icon: "hourglass",
    accent: (props.summary.p75LcpMs > 2500 ? "warning" : "success") as "warning" | "success",
    format: "ms" as const,
  },
  {
    label: t("rum.perf.stats.p95Lcp"),
    value: props.summary.p95LcpMs,
    icon: "hourglass",
    accent: (props.summary.p95LcpMs > 4000 ? "error" : "warning") as "error" | "warning",
    format: "ms" as const,
  },
  {
    label: t("rum.perf.stats.p75Inp"),
    value: props.summary.p75InpMs,
    icon: "touch-1",
    accent: (props.summary.p75InpMs > 200 ? "warning" : "success") as "warning" | "success",
    format: "ms" as const,
  },
  {
    label: t("rum.perf.stats.p95Inp"),
    value: props.summary.p95InpMs,
    icon: "touch-1",
    accent: (props.summary.p95InpMs > 500 ? "error" : "warning") as "error" | "warning",
    format: "ms" as const,
  },
  {
    label: t("rum.perf.stats.p75Cls"),
    value: props.summary.p75Cls.toFixed(3),
    icon: "move",
    accent: (props.summary.p75Cls > 0.1 ? "warning" : "success") as "warning" | "success",
  },
  {
    label: t("rum.perf.stats.p75Fcp"),
    value: props.summary.p75FcpMs,
    icon: "flash",
    accent: (props.summary.p75FcpMs > 1800 ? "warning" : "success") as "warning" | "success",
    format: "ms" as const,
  },
  {
    label: t("rum.perf.stats.p75Ttfb"),
    value: props.summary.p75TtfbMs,
    icon: "meter-alt",
    accent: (props.summary.p75TtfbMs > 800 ? "warning" : "success") as "warning" | "success",
    format: "ms" as const,
  },
  {
    label: t("rum.perf.stats.apdex"),
    value: props.summary.apdex.toFixed(2),
    icon: "meter",
    accent: (props.summary.apdex < 0.8 ? "warning" : "success") as "warning" | "success",
  },
]);
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard v-for="(card, i) in cards" :key="i" v-bind="card" />
  </div>
</template>
