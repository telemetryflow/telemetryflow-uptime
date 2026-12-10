<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoPageHeader, TfoSectionCard } from "@/platform";
import { TfoIcon } from "@/platform";
import { NAlert } from "naive-ui";
import { useExemplarsData } from "./useExemplarsData";
import {
  ExemplarsStatPanels,
  ExemplarsChart,
  ExemplarsMetricFilter,
  ExemplarsTable,
  ExemplarsDetailDrawer,
} from "./components";

const { t } = useI18n();

const chartCollapsed = ref(false);

const {
  showDrawer,
  exemplarsStore,
  statCards,
  columns,
  chartLoading,
  exemplarOption,
  getMetricColor,
  selectExemplar,
  handleMetricFilter,
  fetchStoreData,
  refreshChart,
} = useExemplarsData();

function handleFilterRefresh() {
  fetchStoreData();
  refreshChart();
}
</script>

<template>
  <div class="page exemplars-page">
    <TfoPageHeader
      :title="t('telemetry.exemplars.title')"
      :subtitle="t('telemetry.exemplars.subtitle')"
    />

    <ExemplarsStatPanels :stat-cards="statCards" />

    <NAlert type="info" closable>
      <template #icon><TfoIcon icon="information" /></template>
      {{ t('telemetry.exemplars.infoBanner') }}
    </NAlert>

    <TfoSectionCard
      :title="t('telemetry.exemplars.sectionChart')"
      icon="chart-scatter"
      v-model:collapsed="chartCollapsed"
    >
      <ExemplarsChart :option="exemplarOption" :loading="chartLoading" />
    </TfoSectionCard>

    <ExemplarsMetricFilter
      :metric-names="exemplarsStore.metricNames"
      :selected-metric="exemplarsStore.selectedMetric ?? ''"
      :get-metric-color="getMetricColor"
      @filter-change="handleMetricFilter"
      @apply="handleFilterRefresh"
      @refresh="handleFilterRefresh"
    />

    <ExemplarsTable
      :columns="columns"
      :data="exemplarsStore.filteredExemplars"
      :loading="exemplarsStore.loading"
    />

    <ExemplarsDetailDrawer
      :show="showDrawer"
      :exemplar="exemplarsStore.selectedExemplar ?? null"
      :correlation="exemplarsStore.correlation"
      @update:show="showDrawer = $event"
    />
  </div>
</template>
