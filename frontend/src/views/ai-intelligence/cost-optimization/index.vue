<script setup lang="ts">
// Cloud Cost overview — thin orchestrator. All state/derivation lives in
// ./useCloudCostData; each visual section is a self-contained component.
import { ref } from "vue";
import {
  TfoPageHeader,
  TfoButton,
  TfoSectionCard,
  TfoIcon,
  TfoSeverityBanner,
  TfoTopListCard,
} from "@/platform";
import {
  CostKpiPanels,
  CostSpendTrendChart,
  CostByServiceTable,
  CostSankeyChart,
} from "./components";
import { useI18n } from "vue-i18n";
import { useCloudCostData } from "./useCloudCostData";

const { t } = useI18n();
const sankeyCollapsed = ref(false);

const {
  loading,
  canWrite,
  kpis,
  showBudgetBanner,
  budgetsOverThreshold,
  topServiceItems,
  topAccountItems,
  spendTrendOption,
  breakdownPoints,
  serviceRows,
  generateRecommendations,
  goTo,
} = useCloudCostData();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('aiIntelligence.cost.overview.title')"
      :subtitle="t('aiIntelligence.cost.overview.subtitle')"
      icon="carbon:piggy-bank"
    >
      <template #actions>
        <TfoButton variant="secondary" @click="goTo('CostOptimizationAccounts')">
          <template #icon-left><TfoIcon icon="carbon:cloud" :size="15" /></template>
          {{ t('aiIntelligence.cost.actions.accounts') }}
        </TfoButton>
        <TfoButton variant="secondary" @click="goTo('CostOptimizationBudgets')">
          <template #icon-left><TfoIcon icon="carbon:chart-bar" :size="15" /></template>
          {{ t('aiIntelligence.cost.actions.budgets') }}
        </TfoButton>
        <TfoButton
          v-if="canWrite"
          variant="primary"
          @click="generateRecommendations"
        >
          <template #icon-left><TfoIcon icon="carbon:recommend" :size="15" /></template>
          {{ t('aiIntelligence.cost.actions.generateRecommendations') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <CostKpiPanels :kpis="kpis" />

    <TfoSeverityBanner
      v-if="showBudgetBanner"
      severity="warning"
      :title="t('aiIntelligence.cost.banner.budgetsOverThresholdTitle')"
      :description="t('aiIntelligence.cost.banner.budgetsOverThresholdDesc')"
      :count="budgetsOverThreshold"
    >
      <template #actions>
        <TfoButton variant="secondary" size="sm" @click="goTo('CostOptimizationBudgets')">
          {{ t('aiIntelligence.cost.actions.reviewBudgets') }}
        </TfoButton>
      </template>
    </TfoSeverityBanner>

    <div class="grid grid--2" style="align-items: start; gap: 16px">
      <CostSpendTrendChart :option="spendTrendOption" :loading="loading" />
      <TfoTopListCard
        :title="t('aiIntelligence.cost.overview.topServices')"
        icon="carbon:cloud-services"
        :items="topServiceItems"
        :loading="loading"
        @item-click="goTo('CostOptimizationRecommendations')"
      />
    </div>

    <div class="grid grid--2" style="align-items: start; gap: 16px">
      <TfoTopListCard
        :title="t('aiIntelligence.cost.overview.spendByProvider')"
        icon="carbon:cloud"
        :items="topAccountItems"
        :loading="loading"
        @item-click="goTo('CostOptimizationAccounts')"
      />
      <TfoSectionCard
        :title="t('aiIntelligence.cost.overview.costFlow')"
        icon="carbon:flow"
        v-model:collapsed="sankeyCollapsed"
      >
        <CostSankeyChart :data="breakdownPoints" :height="360" />
      </TfoSectionCard>
    </div>

    <CostByServiceTable :rows="serviceRows" :loading="loading" />
  </div>
</template>
