<script setup lang="ts">
// RUM Sessions — dedicated paginated sessions explorer. Thin orchestrator:
// reuses useRumData for the sessions list (server-side pagination) and the
// shared filter/stat components. Stat row first, then filter, then the full
// sessions table (magnify → session detail).
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { TfoPageHeader } from "@/platform";
import { RumStatRow, RumFilter, RumSessionsTable } from "../components";
import {
  RumSessionsVolumeSection,
  RumSessionsEngagementSection,
} from "./components";
import { useRumData } from "../useRumData";
import type { RumSessionRow } from "@/api/rum";

const { t } = useI18n();
const router = useRouter();

const {
  loading,
  overview,
  timeseries,
  sessions,
  total,
  page,
  pageSize,
  draftFilter,
  updateFilter,
  applyFilters,
  resetFilters,
  changePage,
} = useRumData();

function openSession(row: RumSessionRow) {
  void router.push(`/signals/rum/sessions/${encodeURIComponent(row.sessionId)}`);
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('rum.sessions.pageTitle')"
      :subtitle="t('rum.sessions.pageSubtitle')"
      icon="carbon:user-multiple"
    />

    <RumStatRow :overview="overview" />

    <RumFilter
      :filter-state="draftFilter"
      @update:filter="updateFilter"
      @apply="applyFilters"
      @refresh="resetFilters"
    />

    <RumSessionsVolumeSection :buckets="timeseries" :loading="loading" />
    <RumSessionsEngagementSection :buckets="timeseries" :loading="loading" />

    <RumSessionsTable
      :rows="sessions"
      :loading="loading"
      remote
      :total="total"
      :page="page"
      :page-size="pageSize"
      @view="openSession"
      @update:page="changePage"
    />
  </div>
</template>
