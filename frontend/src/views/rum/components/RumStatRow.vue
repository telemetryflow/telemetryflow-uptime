<script setup lang="ts">
/**
 * RumStatRow — MANDATORY 8-card KPI row for the RUM Overview. Presentational:
 * receives the real overview response and renders exactly 8 TfoStatCards
 * (grounded in IRumQueryRepository.getOverview field-for-field).
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";
import type { RumOverview } from "@/api/rum";

const { t } = useI18n();

const props = defineProps<{
  overview: RumOverview;
}>();

const cards = computed(() => [
  {
    label: t("rum.stats.sessions"),
    value: props.overview.sessions,
    icon: "user-multiple",
    accent: "primary" as const,
    format: "compact" as const,
  },
  {
    label: t("rum.stats.activeUsers"),
    value: props.overview.activeUsers,
    icon: "user-activity",
    accent: "info" as const,
    format: "compact" as const,
  },
  {
    label: t("rum.stats.viewsPerSession"),
    value: props.overview.viewsPerSession.toFixed(1),
    icon: "view",
    accent: "info" as const,
  },
  {
    label: t("rum.stats.p75Lcp"),
    value: props.overview.p75LcpMs,
    icon: "hourglass",
    accent: (props.overview.p75LcpMs > 2500 ? "warning" : "success") as "warning" | "success",
    format: "ms" as const,
  },
  {
    label: t("rum.stats.p75Inp"),
    value: props.overview.p75InpMs,
    icon: "touch-1",
    accent: (props.overview.p75InpMs > 200 ? "warning" : "success") as "warning" | "success",
    format: "ms" as const,
  },
  {
    label: t("rum.stats.p75Cls"),
    value: props.overview.p75Cls.toFixed(3),
    icon: "move",
    accent: (props.overview.p75Cls > 0.1 ? "warning" : "success") as "warning" | "success",
  },
  {
    label: t("rum.stats.errorRate"),
    value: `${props.overview.errorRate.toFixed(1)}%`,
    icon: "warning-alt",
    accent: (props.overview.errorRate > 5 ? "error" : "warning") as "error" | "warning",
  },
  {
    label: t("rum.stats.apdex"),
    value: props.overview.apdex.toFixed(2),
    icon: "meter",
    accent: (props.overview.apdex < 0.8 ? "warning" : "success") as "warning" | "success",
  },
]);
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard v-for="(card, i) in cards" :key="i" v-bind="card" />
  </div>
</template>
