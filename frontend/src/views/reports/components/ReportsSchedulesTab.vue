<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useReports } from '../useReportsState';
import ReportsScheduleStatPanels from './ReportsScheduleStatPanels.vue';
import ReportsScheduleFilter from './ReportsScheduleFilter.vue';
import type { ReportDefinition } from '@/types/report';

const { t } = useI18n();
const {
  filteredSchedules,
  scheduledDefinitions,
  scheduleReadOnlyColumns,
  reportsLoading,
  applyScheduleFilters,
  resetScheduleFilters,
} = useReports();
</script>

<template>
  <div class="page">
    <!-- 1. Stat panel row (mandatory first block) -->
    <ReportsScheduleStatPanels />

    <!-- 2. Filter -->
    <ReportsScheduleFilter
      :filtered-count="filteredSchedules.length"
      :total-count="scheduledDefinitions.length"
      @apply="applyScheduleFilters"
      @refresh="resetScheduleFilters"
    />

    <!-- 3. Datatable -->
    <TfoDataTable
      :title="t('reports.schedules.title')"
      icon="carbon:time"
      :columns="scheduleReadOnlyColumns"
      :data="filteredSchedules"
      :loading="reportsLoading"
      :row-key="(row: ReportDefinition) => row.id"
      :scroll-x="1280"
      searchable
      :search-columns="['name', 'type', 'schedule']"
      :search-placeholder="t('reports.schedules.searchPlaceholder')"
      exportable
      export-filename="report-schedules"
      show-count
      :count-label="t('reports.schedules.countLabel')"
      empty-icon="carbon:time"
      :empty-title="t('reports.schedules.empty.title')"
      :empty-description="t('reports.schedules.empty.description')"
    />
  </div>
</template>
