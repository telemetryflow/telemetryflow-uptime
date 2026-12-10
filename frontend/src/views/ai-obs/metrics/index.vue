<script setup lang="ts">
// AI Observability Metrics Dashboard (LLM Metrics Dashboard). Thin orchestrator:
// all state lives in useAiObsMetricsData; each section is a self-contained
// component. Stat row is first, then filter, then chart sections, then tables.
import { useI18n } from "vue-i18n";
import { TfoPageHeader } from "@/platform";
import {
  MetricsStatRow,
  MetricsFilter,
  MetricsTrafficSection,
  MetricsCostSection,
  MetricsActivitySection,
  MetricsTokenDetailSection,
  MetricsQualitySection,
  MetricsModelsTable,
  MetricsCardinalityTable,
  MetricsAnomaliesTable,
} from "./components";
import { useAiObsMetricsData } from "./useAiObsMetricsData";

const { t } = useI18n();

const {
  loading,
  timeseries,
  models,
  tokenDetails,
  annotationScores,
  cardinality,
  anomalies,
  totals,
  modelCount,
  topCostModel,
  draftFilter,
  updateFilter,
  applyFilters,
  resetFilters,
} = useAiObsMetricsData();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('aiObsMetrics.title')"
      :subtitle="t('aiObsMetrics.subtitle')"
      icon="carbon:chart-multitype"
    />

    <MetricsStatRow
      :trace-count="totals.traceCount"
      :p95-latency-ms="totals.p95LatencyMs"
      :cost-usd="totals.costUsd"
      :total-tokens="totals.totalTokens"
      :llm-error-rate="totals.llmErrorRate"
      :tool-error-rate="totals.toolErrorRate"
      :model-count="modelCount"
      :top-cost-model="topCostModel"
    />

    <MetricsFilter
      :filter-state="draftFilter"
      @update:filter="updateFilter"
      @apply="applyFilters"
      @refresh="resetFilters"
    />

    <MetricsTrafficSection :buckets="timeseries" :loading="loading" />
    <MetricsCostSection :buckets="timeseries" :loading="loading" />
    <MetricsActivitySection :buckets="timeseries" :loading="loading" />
    <MetricsTokenDetailSection :token-details="tokenDetails" :loading="loading" />
    <MetricsQualitySection :scores="annotationScores" :loading="loading" />

    <MetricsModelsTable :rows="models.byCost" :loading="loading" />
    <MetricsCardinalityTable :rows="cardinality.attributes" :loading="loading" />
    <MetricsAnomaliesTable :rows="anomalies.anomalies" :loading="loading" />
  </div>
</template>
