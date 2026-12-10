<script setup lang="ts">
/**
 * RumResourcesStatRow — MANDATORY 8-card KPI row for the RUM Resources page.
 * Window total comes from the paginated total; timing/method KPIs are derived
 * from the loaded resource rows (/resources) — real data, never fabricated.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";

const { t } = useI18n();

const props = defineProps<{
  totalResources: number;
  avgDuration: number;
  p95Duration: number;
  slowestDuration: number;
  errorResponses: number;
  distinctHosts: number;
  getCount: number;
  postCount: number;
}>();

const cards = computed(() => [
  {
    label: t("rum.resources.stats.total"),
    value: props.totalResources,
    icon: "data-table",
    accent: "primary" as const,
    format: "compact" as const,
  },
  {
    label: t("rum.resources.stats.avgDuration"),
    value: props.avgDuration,
    icon: "time",
    accent: (props.avgDuration > 500 ? "warning" : "success") as "warning" | "success",
    format: "ms" as const,
  },
  {
    label: t("rum.resources.stats.p95Duration"),
    value: props.p95Duration,
    icon: "hourglass",
    accent: (props.p95Duration > 1000 ? "error" : "warning") as "error" | "warning",
    format: "ms" as const,
  },
  {
    label: t("rum.resources.stats.slowest"),
    value: props.slowestDuration,
    icon: "meter-alt",
    accent: "error" as const,
    format: "ms" as const,
  },
  {
    label: t("rum.resources.stats.errorResponses"),
    value: props.errorResponses,
    icon: "warning-alt",
    accent: (props.errorResponses > 0 ? "error" : "success") as "error" | "success",
    format: "compact" as const,
  },
  {
    label: t("rum.resources.stats.distinctHosts"),
    value: props.distinctHosts,
    icon: "network-3",
    accent: "info" as const,
  },
  {
    label: t("rum.resources.stats.getCount"),
    value: props.getCount,
    icon: "download",
    accent: "info" as const,
    format: "compact" as const,
  },
  {
    label: t("rum.resources.stats.postCount"),
    value: props.postCount,
    icon: "upload",
    accent: "warning" as const,
    format: "compact" as const,
  },
]);
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard v-for="(card, i) in cards" :key="i" v-bind="card" />
  </div>
</template>
