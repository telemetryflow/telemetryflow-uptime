<script setup lang="ts">
// PostmortemsStatPanels — 4-card KPI row: Total / Draft / In Review /
// Published. Values are driven by real postmortem data (composable computeds).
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
