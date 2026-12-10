<script setup lang="ts">
import { TfoStatCard } from "@/platform";
import type { StatPanelConfig } from "@/utils/stat-panel";

interface Props {
  cards: StatPanelConfig[];
}
defineProps<Props>();

// Per-card accent + value color cycle so each KPI value "pops" with its own
// hue. Indexed by position in cards. Colors chosen from the brand palette.
type StatCardAccent = "default" | "primary" | "success" | "warning" | "error" | "info";
const statCardAccents: StatCardAccent[] = ["primary", "info", "success", "warning"];
const statCardValueColors: string[] = ["#0d9888", "#3b82f6", "#22c55e", "#f59e0b"];

function statCardAccent(index: number): StatCardAccent {
  return statCardAccents[index % statCardAccents.length] ?? "default";
}
function statCardValueColor(index: number): string {
  return statCardValueColors[index % statCardValueColors.length] ?? "#0d9888";
}
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      v-for="(card, index) in cards"
      :key="index"
      :label="card.title"
      :value="card.value"
      :icon="card.icon"
      :accent="statCardAccent(index)"
      :value-color="statCardValueColor(index)"
    />
  </div>
</template>
