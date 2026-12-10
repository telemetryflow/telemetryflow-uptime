<script setup lang="ts">
// EventsStatPanels — 4-card KPI row: Total events / Triggered / Acknowledged /
// Resolved. Values from the derived event feed (composable computeds).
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
