<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useReports } from '../useReportsState';
import type { ReportDefinition } from '@/types/report';

const { t } = useI18n();
const {
  filteredDefinitions,
  definitionColumns,
  reportsLoading,
  openCreateModal,
} = useReports();
</script>

<template>
  <TfoDataTable
    :title="t('reports.definitions.title')"
    icon="carbon:report"
    :columns="definitionColumns"
    :data="filteredDefinitions"
    :loading="reportsLoading"
    :row-key="(row: ReportDefinition) => row.id"
    :scroll-x="980"
    searchable
    :search-columns="['name', 'type', 'schedule']"
    :search-placeholder="t('reports.definitions.searchPlaceholder')"
    exportable
    export-filename="report-definitions"
    show-count
    :count-label="t('reports.definitions.countLabel')"
    empty-icon="carbon:report"
    :empty-title="t('reports.definitions.empty.title')"
    :empty-description="t('reports.definitions.empty.description')"
  >
    <template #actions>
      <TfoButton
        variant="primary"
        size="sm"
        @click="openCreateModal"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:add" />
        </template>
        {{ t('reports.actions.createReport') }}
      </TfoButton>
    </template>
  </TfoDataTable>
</template>
