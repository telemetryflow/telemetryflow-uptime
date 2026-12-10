<script setup lang="ts">
/**
 * PlaygroundStatRow — MANDATORY 4-card KPI row for the LLM Playground. Renders
 * models compared, fastest model, cheapest model, and total run cost from the
 * real comparison result (never blank — falls back to zero/dash).
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";

const { t } = useI18n();

const props = defineProps<{
  modelsCompared: number;
  fastestModel: string;
  fastestLatencyMs: number;
  cheapestModel: string;
  totalCost: number;
}>();

const cards = computed(() => [
  {
    label: t("aiObsPlayground.stats.modelsCompared"),
    value: props.modelsCompared,
    icon: "compare",
    accent: "primary" as const,
    format: "number" as const,
  },
  {
    label: t("aiObsPlayground.stats.fastest"),
    value: props.fastestModel,
    icon: "flash",
    accent: "success" as const,
  },
  {
    label: t("aiObsPlayground.stats.cheapest"),
    value: props.cheapestModel,
    icon: "currency-dollar",
    accent: "info" as const,
  },
  {
    label: t("aiObsPlayground.stats.totalCost"),
    value: `$${props.totalCost.toFixed(6)}`,
    icon: "meter",
    accent: "warning" as const,
  },
]);
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard v-for="(card, i) in cards" :key="i" v-bind="card" />
  </div>
</template>
