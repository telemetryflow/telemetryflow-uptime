<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import { useReportDetailTable } from '@/composables/useReportDetail';
import type { ReportTableData } from '@/types/report';

interface Props {
  table: ReportTableData;
  tableIndex: number;
  defaultExpanded?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  defaultExpanded: true,
});

const { t } = useI18n();
const { buildTableColumns } = useReportDetailTable();

const columns = computed(() => buildTableColumns(props.table));
// Adaptive x-scroll: sum of per-column min widths so the table scrolls only
// when the columns genuinely exceed the viewport, and flexes full-width otherwise.
const scrollX = computed(() => columns.value.length * 160);
const exportFilename = computed(
  () => `report-${props.table.title.replace(/\s+/g, '-').toLowerCase()}`,
);
</script>

<template>
  <TfoDataTable
    :title="table.title"
    icon="carbon:table"
    :columns="columns"
    :data="table.rows"
    :scroll-x="scrollX"
    :page-size="10"
    show-count
    :count-label="t('reports.table.countLabel')"
    searchable
    :search-placeholder="t('reports.table.searchPlaceholder')"
    exportable
    :export-filename="exportFilename"
  />
</template>
