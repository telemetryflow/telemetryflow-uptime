<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { storeToRefs } from "pinia";
import { TfoPageHeader, TfoFacetSidebar, TfoSectionCard } from "@/platform";
import { useMetricsData } from "./useMetricsData";
import {
  MetricsStatPanels,
  MetricsQueryCard,
  MetricsExamplesCard,
  MetricsResultPanel,
  MetricsTable,
  MetricsDetailDrawer,
  MetricsDistributionChart,
  MetricsCardinalityChart,
} from "./components";

const { t } = useI18n();

const resultCollapsed = ref(false);
const analysisCollapsed = ref(false);

const {
  appStore,
  metricsStore,
  statCards,
  queryInput,
  metricsChartType,
  showSuggestions,
  selectedSuggestionIndex,
  suggestions,
  queryExamples,
  metricsColumns,
  filteredMetricTableData,
  metricsPagination,
  chMetricNames,
  metricsOption,
  resultUnit,
  metricDistribution,
  metricCardinalityByTag,
  handleInput,
  handleKeydown,
  selectSuggestion,
  applyExample,
  executeQuery,
  clearQuery,
  handleMetricSelect,
  showDetailDrawer,
  detailMetricRow,
  detailMetricLabels,
  closeMetricDetail,
  metricFacets,
  selectedFacets,
  facetSidebarCollapsed,
  facetSearchQuery,
  expandedFacets,
  toggleFacet,
  toggleFacetExpanded,
  clearFacets,
} = useMetricsData();

const { loading, error, hasData } = storeToRefs(metricsStore);
const { timeRangeLabel, refreshIntervalLabel } = storeToRefs(appStore);
</script>

<template>
  <div class="page metrics-page">
    <TfoPageHeader
      :title="t('telemetry.metrics.title')"
      :subtitle="t('telemetry.metrics.subtitle')"
    />

    <MetricsStatPanels :cards="statCards" />

    <MetricsQueryCard
      v-model:query="queryInput"
      v-model:show-suggestions="showSuggestions"
      v-model:selected-suggestion-index="selectedSuggestionIndex"
      :suggestions="suggestions"
      :loading="loading"
      :time-range-label="timeRangeLabel"
      :refresh-interval-label="refreshIntervalLabel"
      @input="handleInput"
      @keydown="handleKeydown"
      @execute="executeQuery"
      @select="selectSuggestion"
      @clear="clearQuery"
    />

    <MetricsExamplesCard :examples="queryExamples" @apply="applyExample" />

    <!-- Facet sidebar (Service/Host/Environment from real labels) + results -->
    <div class="metrics-content">
      <TfoFacetSidebar
        :facets="metricFacets"
        :selected-facets="selectedFacets"
        :collapsed="facetSidebarCollapsed"
        :expanded-facets="expandedFacets"
        :search-query="facetSearchQuery"
        @update:collapsed="(v: boolean) => (facetSidebarCollapsed = v)"
        @update:search-query="(v: string) => (facetSearchQuery = v)"
        @toggle-facet="toggleFacet"
        @toggle-expanded="toggleFacetExpanded"
        @clear-all="clearFacets"
      ></TfoFacetSidebar>

      <div class="metrics-main">
        <TfoSectionCard
          :title="t('telemetry.metrics.sectionQueryResult')"
          icon="chart-line"
          v-model:collapsed="resultCollapsed"
        >
          <MetricsResultPanel
            v-model:chart-type="metricsChartType"
            :loading="loading"
            :has-data="hasData"
            :option="metricsOption"
            :unit="resultUnit"
            :subtitle="queryInput"
            :error="error"
          />
        </TfoSectionCard>

        <!-- Distribution + Cardinality-by-tag (real, derived from the query) -->
        <TfoSectionCard
          :title="t('telemetry.metrics.sectionAnalysis')"
          icon="chart-histogram"
          v-model:collapsed="analysisCollapsed"
        >
          <div class="grid grid--2">
            <MetricsDistributionChart
              :option="metricDistribution.option"
              :has-data="metricDistribution.hasData"
              :p50="metricDistribution.p50"
              :p75="metricDistribution.p75"
              :p90="metricDistribution.p90"
              :p95="metricDistribution.p95"
              :p99="metricDistribution.p99"
              :avg="metricDistribution.avg"
            />
            <MetricsCardinalityChart
              :option="metricCardinalityByTag.option"
              :has-data="metricCardinalityByTag.hasData"
            />
          </div>
        </TfoSectionCard>

        <MetricsTable
          :columns="metricsColumns"
          :data="filteredMetricTableData"
          :loading="loading && chMetricNames.length === 0"
          :pagination="metricsPagination"
          @row-select="handleMetricSelect"
        />
      </div>
    </div>

    <!-- Metric Detail right panel (opened via the Action → Detail column) -->
    <MetricsDetailDrawer
      :show="showDetailDrawer"
      :metric="detailMetricRow"
      :labels="detailMetricLabels"
      :all-metrics="chMetricNames"
      @update:show="(v: boolean) => { if (!v) closeMetricDetail(); }"
      @select-metric="(name: string) => { closeMetricDetail(); handleMetricSelect(name); }"
    />
  </div>
</template>
