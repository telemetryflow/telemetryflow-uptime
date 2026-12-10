<script setup lang="ts">
/**
 * Cardinality Explorer (Wave 3, read-only) — thin orchestrator.
 * Stat row first, then filters, overview charts, and the profiles / usage /
 * recommendations tables grouped by collector capability, plus a column detail
 * drawer. All state lives in useCardinalityData.
 */
import { useI18n } from "vue-i18n";
import { TfoPageHeader } from "@/platform";
import {
  CardinalityStatPanels,
  CardinalityFilter,
  CardinalityCharts,
  CardinalityProfilesTable,
  CardinalityUsageTable,
  CardinalityRecommendationsTable,
  CardinalityChangesTable,
  CardinalityDetailPanel,
} from "./components";
import { useCardinalityData } from "./useCardinalityData";

const { t } = useI18n();

const {
  loading,
  changes,
  canManage,
  approveRecommendation,
  rejectRecommendation,
  filteredProfiles,
  filteredUsage,
  filteredRecommendations,
  filterState,
  capabilityOptions,
  signalOptions,
  mappedStatCards,
  tierChartOption,
  capabilityChartOption,
  detail,
  detailLoading,
  openDetail,
  handleFilterUpdate,
  applyFilters,
  resetFilters,
} = useCardinalityData();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('cardinality.title')"
      :subtitle="t('cardinality.subtitle')"
      icon="carbon:chart-histogram"
    />

    <CardinalityStatPanels :stat-cards="mappedStatCards" />

    <CardinalityFilter
      :filter-state="filterState"
      :capability-options="capabilityOptions"
      :signal-options="signalOptions"
      @update:filter="handleFilterUpdate"
      @apply="applyFilters"
      @refresh="resetFilters"
    />

    <CardinalityCharts
      :tier-option="tierChartOption"
      :capability-option="capabilityChartOption"
      :loading="loading"
    />

    <CardinalityProfilesTable
      :profiles="filteredProfiles"
      :loading="loading"
      @view-detail="openDetail"
    />

    <CardinalityUsageTable
      :usage="filteredUsage"
      :loading="loading"
    />

    <CardinalityRecommendationsTable
      :recommendations="filteredRecommendations"
      :loading="loading"
      :can-manage="canManage"
      @approve="approveRecommendation"
      @reject="rejectRecommendation"
    />

    <CardinalityChangesTable
      :changes="changes"
      :loading="loading"
    />

    <CardinalityDetailPanel
      :detail="detail"
      :loading="detailLoading"
    />
  </div>
</template>
