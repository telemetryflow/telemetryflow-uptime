<script setup lang="ts">
/**
 * AiObsStatPanels — the 8-card KPI row (LLM20010–LLM20017).
 * Presentational: receives fully-mapped stat configs from useAiObsData.
 */
import { TfoStatCard } from "@/platform";

defineProps<{
  statCards: any[];
}>();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      v-for="(card, index) in statCards"
      :key="index"
      v-bind="card"
    />
  </div>
</template>
