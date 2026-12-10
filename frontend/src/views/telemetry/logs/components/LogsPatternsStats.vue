<script setup lang="ts">
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import type { StatPanelConfig } from "@/utils";

defineProps<{
  levelGroup1Cards: StatPanelConfig[];  // Trace, Debug, Info
  levelGroup2Cards: StatPanelConfig[];  // Warn, Error, Fatal
  summaryStatCards: StatPanelConfig[];  // Total Logs, Patterns, Services
}>();

function accent(stat: StatPanelConfig) {
  return stat.accent ?? (stat.color && stat.color !== "purple" ? (stat.color as any) : "default");
}
</script>

<template>
  <div class="patterns-stats">
    <!-- Row 1: severity breakdown — Col1 (Trace/Debug/Info) | Col2 (Warn/Error/Fatal) -->
    <div class="patterns-stats__level-row">
      <div class="patterns-stats__group">
        <TfoStatCard
          v-for="stat in levelGroup1Cards"
          :key="stat.title"
          :label="stat.title"
          :value="stat.value"
          :icon="stat.icon"
          :accent="accent(stat)"
          :value-color="stat.valueColor"
        />
      </div>
      <div class="patterns-stats__group">
        <TfoStatCard
          v-for="stat in levelGroup2Cards"
          :key="stat.title"
          :label="stat.title"
          :value="stat.value"
          :icon="stat.icon"
          :accent="accent(stat)"
          :value-color="stat.valueColor"
        />
      </div>
    </div>

    <!-- Row 2: Total Logs (1/2) | Patterns (1/4) | Services (1/4) -->
    <div class="patterns-stats__summary-row">
      <div class="patterns-stats__summary-wide">
        <TfoStatCard
          v-if="summaryStatCards[0]"
          :label="summaryStatCards[0].title"
          :value="summaryStatCards[0].value"
          :icon="summaryStatCards[0].icon"
          :accent="accent(summaryStatCards[0])"
          :value-color="summaryStatCards[0].valueColor"
        />
      </div>
      <div class="patterns-stats__summary-half">
        <TfoStatCard
          v-if="summaryStatCards[1]"
          :label="summaryStatCards[1].title"
          :value="summaryStatCards[1].value"
          :icon="summaryStatCards[1].icon"
          :accent="accent(summaryStatCards[1])"
          :value-color="summaryStatCards[1].valueColor"
        />
        <TfoStatCard
          v-if="summaryStatCards[2]"
          :label="summaryStatCards[2].title"
          :value="summaryStatCards[2].value"
          :icon="summaryStatCards[2].icon"
          :accent="accent(summaryStatCards[2])"
          :value-color="summaryStatCards[2].valueColor"
        />
      </div>
    </div>
  </div>
</template>
