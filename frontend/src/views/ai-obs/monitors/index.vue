<script setup lang="ts">
// AI Monitors — anomaly-derived finding cards + findings table. Thin
// orchestrator: all state lives in useAiObsMonitorsData; each section is a
// self-contained component. Stat row is first, then filter, then finding cards,
// then chart section, then the findings table.
import { useI18n } from "vue-i18n";
import { TfoPageHeader } from "@/platform";
import {
  MonitorsStatRow,
  MonitorsFilter,
  FindingCards,
  FindingsChartSection,
  FindingsTable,
} from "./components";
import { useAiObsMonitorsData } from "./useAiObsMonitorsData";

const { t } = useI18n();

const {
  loading,
  filteredFindings,
  stats,
  severityBreakdown,
  metricBreakdown,
  draftFilter,
  updateFilter,
  applyFilters,
  resetFilters,
} = useAiObsMonitorsData();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('aiObsMonitors.title')"
      :subtitle="t('aiObsMonitors.subtitle')"
      icon="carbon:warning-hex"
    />

    <MonitorsStatRow
      :total="stats.total"
      :critical="stats.critical"
      :warning="stats.warning"
      :info="stats.info"
      :cost="stats.cost"
      :latency="stats.latency"
      :models="stats.models"
      :max-pct="stats.maxPct"
    />

    <MonitorsFilter
      :filter-state="draftFilter"
      @update:filter="updateFilter"
      @apply="applyFilters"
      @refresh="resetFilters"
    />

    <FindingCards :findings="filteredFindings" />

    <FindingsChartSection
      :severity-breakdown="severityBreakdown"
      :metric-breakdown="metricBreakdown"
      :loading="loading"
    />

    <FindingsTable :rows="filteredFindings" :loading="loading" />
  </div>
</template>
