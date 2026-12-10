<script setup lang="ts">
// IncidentsStatPanels — 4-card KPI row: Total / Firing / Acknowledged /
// Resolved. Values are driven by real incident data (composable computeds).
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import type { StatPanelConfig } from "@/utils/stat-panel";

defineProps<{ cards: StatPanelConfig[] }>();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      v-for="(card, i) in cards"
      :key="i"
      v-bind="card"
    />
  </div>
</template>
