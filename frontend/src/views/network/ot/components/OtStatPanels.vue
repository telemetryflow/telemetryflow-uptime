<script setup lang="ts">
// OTM stat panel row — TfoStatCard KPIs. Values are derived from real
// responses upstream. Reused by the industrial overview (8 cards) and the
// Purdue map (8 cards).
import TfoStatCard from '@/platform/components/cards/TfoStatCard.vue';

interface StatCard {
  title: string;
  value: string | number;
  icon: string;
  accent: 'default' | 'primary' | 'success' | 'warning' | 'error' | 'info';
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
