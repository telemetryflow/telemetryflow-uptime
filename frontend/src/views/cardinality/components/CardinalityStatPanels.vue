<script setup lang="ts">
/**
 * CardinalityStatPanels — 8-card overview KPI row (CRD20001–CRD20008).
 * Presentational: receives mapped registry cards, renders TfoStatCard grid.
 */
import { TfoStatCard } from "@/platform";

defineProps<{ statCards: any[] }>();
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
