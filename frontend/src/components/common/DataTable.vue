<script setup lang="ts">
/**
 * Reusable DataTable component
 * Wraps TfoDataTable with consistent styling and common features
 */
import { computed } from 'vue';
import type { DataTableColumn, DataTableRowKey, PaginationProps } from 'naive-ui';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import TfoButton from '@/platform/components/buttons/TfoButton.vue';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import EmptyState from './EmptyState.vue';
import { exportToCSV, exportToJSON, getExportFilename } from '@/utils';


type RowData = any;

interface Props {
  columns: DataTableColumn<RowData>[];
  data: RowData[];
  rowKey?: DataTableRowKey;
  loading?: boolean;
  striped?: boolean;
  bordered?: boolean;
  bottomBordered?: boolean;
  singleLine?: boolean;
  singleColumn?: boolean;
  size?: 'small' | 'medium' | 'large';
  maxHeight?: string | number;
  minHeight?: string | number;
  scrollX?: string | number;
  pagination?: PaginationProps | false;
  emptyIcon?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  virtualScroll?: boolean;
  rowClassName?: string | ((row: RowData, index: number) => string);
  rowProps?: (row: RowData, index: number) => Record<string, unknown>;
  clickable?: boolean;
  exportable?: boolean;
  exportFilename?: string;
}

const props = withDefaults(defineProps<Props>(), {
  rowKey: 'id',
  loading: false,
  striped: true,
  bordered: false,
  bottomBordered: true,
  singleLine: true,
  singleColumn: false,
  size: 'medium',
  maxHeight: '600px',
  pagination: false,
  emptyIcon: 'carbon:data-table',
  emptyTitle: 'No data',
  emptyDescription: 'No records to display',
  virtualScroll: false,
  clickable: false,
  exportable: false,
  exportFilename: 'data-export',
});

const emit = defineEmits<{
  'update:checked-row-keys': [keys: (string | number)[]];
  'update:expanded-row-keys': [keys: (string | number)[]];
  'update:sorter': [sorter: { columnKey: string; order: 'ascend' | 'descend' | false }];
  'update:filters': [filters: Record<string, unknown>];
  'update:page': [page: number];
  'update:page-size': [pageSize: number];
  'row-click': [row: RowData, index: number];
}>();

const showEmpty = computed(() => !props.loading && props.data.length === 0);

// Inject ellipsis on all columns that don't already define it,
// so cell text never overflows its column boundary.
const processedColumns = computed<DataTableColumn<RowData>[]>(() =>
  props.columns.map(col => {
    if ('ellipsis' in col || col.type === 'selection' || col.type === 'expand') return col;
    return { ...col, ellipsis: { tooltip: true } };
  }),
);

const pageSize = computed(() => {
  if (props.pagination !== false && props.pagination?.pageSize) {
    return props.pagination.pageSize;
  }
  return undefined;
});

// Export functions
const exportColumns = computed(() => {
  return props.columns
    .filter(col => 'key' in col && col.key !== 'actions' && col.key !== 'action')
    .map(col => ({
      key: String((col as { key: string }).key),
      title: String((col as { title?: string }).title || (col as { key: string }).key),
    }));
});

function handleExportCSV() {
  if (props.data.length === 0) return;
  const filename = getExportFilename(props.exportFilename);
  exportToCSV(props.data, filename, exportColumns.value);
}

function handleExportJSON() {
  if (props.data.length === 0) return;
  const filename = getExportFilename(props.exportFilename);
  exportToJSON(props.data, filename);
}
</script>

<template>
  <div style="width:100%">
    <!-- Export Toolbar -->
    <div
      v-if="exportable && data.length > 0"
      style="display:flex;align-items:center;gap:12px;margin-bottom:12px;padding:8px 0"
    >
      <slot name="toolbar-left" />
      <div style="flex:1" />
      <slot name="toolbar-right" />
      <div style="display:flex;gap:4px">
        <TfoButton
          size="sm"
          :disabled="loading"
          @click="handleExportCSV"
        >
          <TfoIcon icon="carbon:download" /> CSV
        </TfoButton>
        <TfoButton
          size="sm"
          :disabled="loading"
          @click="handleExportJSON"
        >
          <TfoIcon icon="carbon:json-reference" /> JSON
        </TfoButton>
      </div>
    </div>

    <EmptyState
      v-if="showEmpty"
      :icon="emptyIcon"
      :title="emptyTitle"
      :description="emptyDescription"
    >
      <slot name="empty-action" />
    </EmptyState>
    <TfoDataTable
      v-else
      :columns="processedColumns"
      :data="data"
      :page-size="pageSize"
    />
  </div>
</template>
