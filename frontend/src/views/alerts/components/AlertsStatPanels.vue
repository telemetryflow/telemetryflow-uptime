<script setup lang="ts">
// AlertsStatPanels — severity-first KPI chip row (critical / warning / info /
// resolved / acknowledged / silenced). Driven by the stat-panel registry.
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
