<script setup lang="ts">
// Discovery stat row — 4 TfoStatCard KPIs (Total Jobs, Running, Completed,
// Devices Discovered). Values derived from the job list upstream.
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import type { DiscoveryStatCard } from "../useNetworkDiscoveryData";

defineProps<{ cards: DiscoveryStatCard[] }>();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard v-for="card in cards" :key="card.title" v-bind="card" />
  </div>
</template>
