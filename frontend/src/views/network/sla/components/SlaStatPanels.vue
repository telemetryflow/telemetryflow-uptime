<script setup lang="ts">
// SLA stat row — 4 TfoStatCard KPIs (Uptime %, Downtime, Incidents, MTTR).
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import type { SlaStatCard } from "../useNetworkSlaData";

defineProps<{ cards: SlaStatCard[] }>();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard v-for="card in cards" :key="card.title" v-bind="card" />
  </div>
</template>
