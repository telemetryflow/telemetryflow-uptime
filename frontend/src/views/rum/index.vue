<script setup lang="ts">
// RUM Overview — thin orchestrator. All state lives in useRumData; each section
// is a self-contained component. Stat row is first, then filter, then chart
// sections, then a recent-sessions table (magnify → session detail).
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { TfoPageHeader } from "@/platform";
import {
  RumStatRow,
  RumFilter,
  RumTrafficSection,
  RumVitalsSection,
  RumErrorsSection,
  RumSessionsTable,
} from "./components";
import { useRumData } from "./useRumData";
import type { RumSessionRow } from "@/api/rum";

const { t } = useI18n();
const router = useRouter();

const {
  loading,
  overview,
  timeseries,
  sessions,
  draftFilter,
  updateFilter,
  applyFilters,
  resetFilters,
} = useRumData();

function openSession(row: RumSessionRow) {
  void router.push(`/signals/rum/sessions/${encodeURIComponent(row.sessionId)}`);
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('rum.title')"
      :subtitle="t('rum.subtitle')"
      icon="carbon:user-activity"
    />

    <RumStatRow :overview="overview" />

    <RumFilter
      :filter-state="draftFilter"
      @update:filter="updateFilter"
      @apply="applyFilters"
      @refresh="resetFilters"
    />

    <RumTrafficSection :buckets="timeseries" :loading="loading" />
    <RumVitalsSection :buckets="timeseries" :loading="loading" />
    <RumErrorsSection :buckets="timeseries" :loading="loading" />

    <RumSessionsTable :rows="sessions" :loading="loading" @view="openSession" />
  </div>
</template>
