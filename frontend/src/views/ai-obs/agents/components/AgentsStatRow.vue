<script setup lang="ts">
/**
 * AgentsStatRow — MANDATORY 4-card KPI row for the Agent Registry page.
 * Presentational: renders exactly 4 TfoStatCards from real derived counts.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";

const { t } = useI18n();

const props = defineProps<{
  total: number;
  active: number;
  inactive: number;
  firstParty: number;
}>();

const cards = computed(() => [
  {
    label: t("aiObsAgents.stats.total"),
    value: props.total,
    icon: "bot",
    accent: "primary" as const,
    format: "number" as const,
  },
  {
    label: t("aiObsAgents.stats.active"),
    value: props.active,
    icon: "checkmark-outline",
    accent: "success" as const,
    format: "number" as const,
  },
  {
    label: t("aiObsAgents.stats.inactive"),
    value: props.inactive,
    icon: "pause-outline",
    accent: (props.inactive > 0 ? "warning" : "success") as "warning" | "success",
    format: "number" as const,
  },
  {
    label: t("aiObsAgents.stats.firstParty"),
    value: props.firstParty,
    icon: "enterprise",
    accent: "info" as const,
    format: "number" as const,
  },
]);
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard v-for="(card, i) in cards" :key="i" v-bind="card" />
  </div>
</template>
