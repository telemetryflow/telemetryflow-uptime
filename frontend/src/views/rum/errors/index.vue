<script setup lang="ts">
// RUM Errors — thin orchestrator. JS error groups (/errors) + errors-over-time
// and top error types charts. Stat row first, then filter, then chart sections,
// then the error-groups table.
import { useI18n } from "vue-i18n";
import { TfoPageHeader } from "@/platform";
import { RumFilter } from "../components";
import {
  RumErrorsStatRow,
  RumErrorsTrendSection,
  RumErrorTypesSection,
  RumErrorGroupsTable,
} from "./components";
import { useRumErrorsData } from "./useRumErrorsData";

const { t } = useI18n();

const {
  loading,
  overview,
  timeseries,
  groups,
  topTypes,
  totalErrors,
  peakPerInterval,
  avgPerInterval,
  distinctTypes,
  affectedSessions,
  topGroupCount,
  total,
  page,
  pageSize,
  draftFilter,
  updateFilter,
  applyFilters,
  resetFilters,
  changePage,
} = useRumErrorsData();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('rum.errors.title')"
      :subtitle="t('rum.errors.subtitle')"
      icon="carbon:warning-alt"
    />

    <RumErrorsStatRow
      :total-errors="totalErrors"
      :error-groups="total"
      :affected-sessions="affectedSessions"
      :error-rate="overview.errorRate"
      :distinct-types="distinctTypes"
      :top-group-count="topGroupCount"
      :peak-per-interval="peakPerInterval"
      :avg-per-interval="avgPerInterval"
    />

    <RumFilter
      :filter-state="draftFilter"
      @update:filter="updateFilter"
      @apply="applyFilters"
      @refresh="resetFilters"
    />

    <RumErrorsTrendSection :buckets="timeseries" :loading="loading" />
    <RumErrorTypesSection :types="topTypes" :loading="loading" />

    <RumErrorGroupsTable
      :rows="groups"
      :loading="loading"
      remote
      :total="total"
      :page="page"
      :page-size="pageSize"
      @update:page="changePage"
    />
  </div>
</template>
