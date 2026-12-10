<script setup lang="ts">
// Cost Recommendations — thin orchestrator over useCostRecommendationsData.
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoPageHeader, TfoButton, TfoIcon, TfoTopListCard, TfoStatCard, TfoSectionCard } from "@/platform";
import { CostRecommendationsSection, CostSavingsByCategoryChart } from "./components";
import { useCostRecommendationsData } from "./useCostRecommendationsData";

const { t } = useI18n();
const chartCollapsed = ref(false);

const {
  loading,
  generating,
  canWrite,
  filterStatus,
  filterCategory,
  sortedRecommendations,
  totalSavings,
  statCards,
  topSavingsItems,
  load,
  generate,
  updateStatus,
  apply,
} = useCostRecommendationsData();

function onFilterCategory(value: string | undefined) {
  filterCategory.value = value;
  load();
}
function onFilterStatus(value: string | undefined) {
  filterStatus.value = value;
  load();
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('aiIntelligence.cost.recommendations.title')"
      :subtitle="t('aiIntelligence.cost.recommendations.subtitle')"
      icon="carbon:recommend"
    >
      <template #subtitle>
        <span class="page-subtitle">
          {{ t('aiIntelligence.cost.recommendations.potentialSavings') }}
          <strong style="color: #10b981">{{ t('aiIntelligence.cost.recommendations.perMonthValue', { amount: totalSavings.toFixed(0) }) }}</strong>
        </span>
      </template>
      <template #actions>
        <TfoButton
          v-if="canWrite"
          variant="primary"
          :disabled="generating"
          @click="generate"
        >
          <template #icon-left><TfoIcon icon="carbon:watson-machine-learning" :size="15" /></template>
          {{ generating ? t('aiIntelligence.cost.recommendations.analyzing') : t('aiIntelligence.cost.recommendations.generateWithLlm') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <div class="grid grid--stats">
      <TfoStatCard v-for="(card, i) in statCards" :key="i" v-bind="card" />
    </div>

    <!-- Graph (BarChart — savings by category) -->
    <TfoSectionCard
      :title="t('aiIntelligence.cost.recommendations.chart.sectionTitle')"
      icon="carbon:chart-bar"
      v-model:collapsed="chartCollapsed"
    >
      <CostSavingsByCategoryChart :recommendations="sortedRecommendations" :loading="loading" />
    </TfoSectionCard>

    <TfoTopListCard
      :title="t('aiIntelligence.cost.recommendations.topSavings')"
      icon="carbon:piggy-bank"
      :items="topSavingsItems"
      :loading="loading"
      :empty-text="t('aiIntelligence.cost.recommendations.noRecommendationsYet')"
    />

    <CostRecommendationsSection
      :recommendations="sortedRecommendations"
      :loading="loading"
      :can-write="canWrite"
      :filter-category="filterCategory"
      :filter-status="filterStatus"
      @update:filter-category="onFilterCategory"
      @update:filter-status="onFilterStatus"
      @filter-apply="load"
      @refresh="load"
      @apply="apply"
      @dismiss="updateStatus($event, 'dismissed')"
      @implement="updateStatus($event, 'implemented')"
    />
  </div>
</template>
