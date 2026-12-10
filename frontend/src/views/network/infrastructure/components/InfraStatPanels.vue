<script setup lang="ts">
// NIC stat panel row — 8 TfoStatCard KPIs (Total, Up, Degraded, Down, Unknown,
// Probes, Groups, Sensors). Values are derived from real responses upstream.
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";

interface StatCard {
  title: string;
  value: string | number;
  icon: string;
  accent: "default" | "primary" | "success" | "warning" | "error" | "info";
  valueColor?: string;
}

defineProps<{ cards: StatCard[] }>();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      v-for="card in cards"
      :key="card.title"
      v-bind="card"
    />
  </div>
</template>
