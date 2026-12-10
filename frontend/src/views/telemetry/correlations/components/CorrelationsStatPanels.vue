<script setup lang="ts">
import { TfoStatCard } from "@/platform";
import type { StatPanelConfig } from "@/utils/stat-panel";

interface Props {
  statCards: StatPanelConfig[];
}

withDefaults(defineProps<Props>(), {
  statCards: () => [],
});
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      v-for="(card, index) in statCards"
      :key="index"
      :label="card.title"
      :value="card.value"
      :icon="card.icon"
      :accent="(card.accent ?? card.color ?? 'default') as 'primary' | 'success' | 'warning' | 'error' | 'info' | 'default'"
      :value-color="card.valueColor"
    />
  </div>
</template>
