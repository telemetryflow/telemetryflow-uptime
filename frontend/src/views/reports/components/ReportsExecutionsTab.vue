<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useReports } from '../useReportsState';
import type { ReportExecution } from '@/types/report';

const { t } = useI18n();
const {
  filteredExecutions,
  executionColumns,
  reportsLoading,
} = useReports();
</script>

<template>
  <TfoDataTable
    :title="t('reports.executions.title')"
    icon="carbon:play"
    :columns="executionColumns"
    :data="filteredExecutions"
    :loading="reportsLoading"
    :row-key="(row: ReportExecution) => row.id"
    :scroll-x="900"
    searchable
    :search-columns="['reportName', 'status', 'triggeredBy']"
    :search-placeholder="t('reports.executions.searchPlaceholder')"
    exportable
    export-filename="report-executions"
    show-count
    :count-label="t('reports.executions.countLabel')"
    empty-icon="carbon:play"
    :empty-title="t('reports.executions.empty.title')"
    :empty-description="t('reports.executions.empty.description')"
  />
</template>
