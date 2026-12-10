<script setup lang="ts">
/**
 * TracesStatPanels.vue
 *
 * The 4-card KPI row for the Traces page (TRC20001–TRC20004):
 *   - Total Traces, Services, OK, Errors
 *
 * Pure presentational component: it receives the fully-mapped stat card
 * configs from the orchestrator (built by useTracesData → mappedStatCards)
 * and renders them through TfoStatCard. No data fetching lives here.
 */
import { TfoStatCard } from "@/platform";

defineProps<{
  statCards: any[];
}>();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      v-for="(card, index) in statCards"
      :key="index"
      v-bind="card"
    />
  </div>
</template>
