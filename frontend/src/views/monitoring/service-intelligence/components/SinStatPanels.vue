<script setup lang="ts">
/**
 * SIN Stat Panels — mandatory stat row (8 cards, two rows) for the Discover
 * tab. Values are real (derived from summary/services in the composable) with a
 * store fallback so the row is never blank in live mode.
 */
import { computed } from "vue";
import { TfoStatCard } from "@/platform";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";

interface StatValues {
  totalServices: number;
  healthyServices: number;
  degradedServices: number;
  unhealthyServices: number;
  totalDependencies: number;
  avgErrorRate: number;
}

const props = defineProps<{
  stats: StatValues;
  servicesWithTraces: number;
  avgP99: number;
}>();

// Single 8-card stat row (grid--stats wraps to two rows with its own row-gap —
// no bespoke row wrapper / inline spacing needed; matches ServiceMapStatPanels).
const statCards = useStatPanelsFromRegistry(
  [
    "SIN20001",
    "SIN20002",
    "SIN20003",
    "SIN20004",
    "SIN20005",
    "SIN20006",
    "SIN20007",
    "SIN20008",
  ],
  {
    SIN20001: computed(() => props.stats.totalServices),
    SIN20002: computed(() => props.stats.healthyServices),
    SIN20003: computed(() => props.stats.degradedServices),
    SIN20004: computed(() => props.stats.unhealthyServices),
    SIN20005: computed(() => props.stats.totalDependencies),
    SIN20006: computed(() => `${props.stats.avgErrorRate}`),
    SIN20007: computed(() => props.servicesWithTraces),
    SIN20008: computed(() => `${props.avgP99}`),
  },
  undefined,
  { sizeOverride: "default" },
);
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      v-for="(config, index) in statCards"
      :key="`sin-stat-${index}`"
      v-bind="config"
    />
  </div>
</template>
