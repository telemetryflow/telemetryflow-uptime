<script setup lang="ts">
// CostSpendTrendChart — daily spend trend for the current billing period.
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import type { EChartsOption } from "echarts";

defineProps<{ option: EChartsOption; loading?: boolean }>();

const { t } = useI18n();
const collapsed = ref(false);

const queries = computed<QueryRow[]>(() => [
  {
    label: t("aiIntelligence.cost.dailySpend"),
    color: "#14b8a6",
    query: "FETCH cloud_cost AGGREGATE sum(cost_usd) BY day",
    enabled: true,
  },
]);
</script>

<template>
  <TfoSectionCard
    :title="t('aiIntelligence.cost.spendTrend.title')"
    icon="carbon:chart-line"
    v-model:collapsed="collapsed"
  >
    <TfoChartPanel
      :title="t('aiIntelligence.cost.spendTrend.title')"
      icon="carbon:chart-line"
      :subtitle="t('aiIntelligence.cost.spendTrend.subtitle')"
      widget-id="CST10001"
      signal="mixed"
      :description="t('aiIntelligence.cost.spendTrend.description')"
      :option="option"
      :loading="loading"
      :queries="queries"
      :show-type-toggle="false"
      show-query-bar
      :query-collapsed="true"
    />
  </TfoSectionCard>
</template>
