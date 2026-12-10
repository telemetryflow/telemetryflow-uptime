<script setup lang="ts">
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
defineProps<{
  statCards: ReadonlyArray<{
    title: string;
    label?: string;
    value: string | number;
    icon?: string;
    color: string;
    valueColor?: string;
  }>;
}>();
</script>

<template>
  <div class="stat-cards-container">
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="stat in statCards"
        :key="stat.title"
        :label="stat.title"
        :value="String(stat.value)"
        :icon="stat.icon"
        :accent="(stat.color as 'primary' | 'success' | 'warning' | 'error' | 'info' | 'default')"
        :value-color="stat.valueColor"
      />
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/api-keys/components/ApiKeyStatsCards.scss"></style>
