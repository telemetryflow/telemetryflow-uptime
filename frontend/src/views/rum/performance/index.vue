<script setup lang="ts">
// RUM Performance — thin orchestrator. Web Vitals deep-dive (p50/p75/p95 LCP/INP/
// CLS/FCP/TTFB) from the /timeseries endpoint + a by-page performance table from
// /views. Stat row first, then filter, then chart sections, then the table.
import { useI18n } from "vue-i18n";
import { TfoPageHeader } from "@/platform";
import { RumFilter } from "../components";
import {
  RumPerfStatRow,
  RumPerfVitalsSection,
  RumPerfLoadingSection,
  RumPerfPagesTable,
} from "./components";
import { useRumPerformanceData } from "./useRumPerformanceData";

const { t } = useI18n();

const {
  loading,
  summary,
  timeseries,
  pages,
  total,
  page,
  pageSize,
  draftFilter,
  updateFilter,
  applyFilters,
  resetFilters,
  changePage,
} = useRumPerformanceData();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('rum.perf.title')"
      :subtitle="t('rum.perf.subtitle')"
      icon="carbon:meter"
    />

    <RumPerfStatRow :summary="summary" />

    <RumFilter
      :filter-state="draftFilter"
      @update:filter="updateFilter"
      @apply="applyFilters"
      @refresh="resetFilters"
    />

    <RumPerfVitalsSection :buckets="timeseries" :loading="loading" />
    <RumPerfLoadingSection :buckets="timeseries" :loading="loading" />

    <RumPerfPagesTable
      :rows="pages"
      :loading="loading"
      remote
      :total="total"
      :page="page"
      :page-size="pageSize"
      @update:page="changePage"
    />
  </div>
</template>
