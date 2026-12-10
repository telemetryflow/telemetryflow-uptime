<script setup lang="ts">
/**
 * DataTableCard - Combines TfoCard with DataTable and export functionality
 * Provides consistent design with export buttons in card header
 */
import { computed, ref } from 'vue';
import type { DataTableColumn, DataTableRowKey, PaginationProps } from 'naive-ui';
import TfoCard from '@/platform/components/cards/TfoCard.vue';
import TfoBadge from '@/platform/components/badges/TfoBadge.vue';
import TfoButton from '@/platform/components/buttons/TfoButton.vue';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import DataTable from './DataTable.vue';
import LoadingSpinner from './LoadingSpinner.vue';
import { exportToCSV, exportToJSON, getExportFilename } from '@/utils';


type RowData = any;

interface Props {
  // Card props
  title: string;
  icon?: string; // Optional icon before the title (e.g., 'carbon:application')
  size?: 'small' | 'medium' | 'large';

  // DataTable props
  columns: DataTableColumn<RowData>[];
  data: RowData[];
  rowKey?: DataTableRowKey;
  loading?: boolean;
  striped?: boolean;
  bordered?: boolean;
  bottomBordered?: boolean;
  singleLine?: boolean;
  singleColumn?: boolean;
  tableSize?: 'small' | 'medium' | 'large';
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

  // Export props
  exportable?: boolean;
  exportFilename?: string;
  exportColumns?: { key: string; title: string }[];

  // Badge props
  showCount?: boolean;
  countLabel?: string; // e.g., "logs", "traces"

  // Search props
  searchable?: boolean;
  searchPlaceholder?: string;
  searchColumns?: string[]; // Column keys to search in. If not provided, searches all string columns
}

const props = withDefaults(defineProps<Props>(), {
  size: 'small',
  rowKey: 'id',
  loading: false,
  striped: true,
  bordered: false,
  bottomBordered: true,
  singleLine: true,
  singleColumn: false,
  tableSize: 'medium',
  maxHeight: '500px',
  pagination: false,
  emptyIcon: 'carbon:data-table',
  emptyTitle: 'No data',
  emptyDescription: 'No records to display',
  virtualScroll: false,
  clickable: false,
  exportable: true,
  exportFilename: 'data-export',
  showCount: false,
  countLabel: 'records',
  searchable: false,
  searchPlaceholder: 'Search...',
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

// Search query
const searchQuery = ref('');

// Compute search columns from table columns if not provided
const computedSearchColumns = computed(() => {
  if (props.searchColumns) return props.searchColumns;
  return props.columns
    .filter(col => 'key' in col && col.key !== 'actions' && col.key !== 'action')
    .map(col => String((col as { key: string }).key));
});

// Filtered data based on search query
const filteredData = computed(() => {
  if (!props.searchable || !searchQuery.value.trim()) {
    return props.data;
  }

  const query = searchQuery.value.toLowerCase().trim();
  return props.data.filter(row => {
    return computedSearchColumns.value.some(key => {
      const value = row[key];
      if (value === null || value === undefined) return false;
      if (typeof value === 'object') {
        // Handle objects like labels
        return JSON.stringify(value).toLowerCase().includes(query);
      }
      return String(value).toLowerCase().includes(query);
    });
  });
});

// Compute export columns from table columns if not provided
const computedExportColumns = computed(() => {
  if (props.exportColumns) return props.exportColumns;
  return props.columns
    .filter(col => 'key' in col && col.key !== 'actions' && col.key !== 'action')
    .map(col => ({
      key: String((col as { key: string }).key),
      title: String((col as { title?: string }).title || (col as { key: string }).key),
    }));
});

// Export functions - exports filtered data if search is active
function handleExportCSV() {
  if (filteredData.value.length === 0) return;
  const filename = getExportFilename(props.exportFilename);
  exportToCSV(filteredData.value, filename, computedExportColumns.value);
}

function handleExportJSON() {
  if (filteredData.value.length === 0) return;
  const filename = getExportFilename(props.exportFilename);
  exportToJSON(filteredData.value, filename);
}
</script>

<template>
  <TfoCard
    :title="title"
    :icon="icon"
    :size="size"
  >
    <template #header-extra>
      <div style="display:flex;align-items:center;gap:8px">
        <slot name="header-extra-left" />
        <!-- Search input -->
        <n-input
          v-if="searchable"
          v-model:value="searchQuery"
          :placeholder="searchPlaceholder"
          clearable
          size="small"
          style="width:220px"
        >
          <template #prefix>
            <TfoIcon icon="carbon:search" />
          </template>
        </n-input>
        <!-- Count badge -->
        <TfoBadge
          v-if="showCount"
          variant="info"
        >
          <span style="font-weight:600">{{ filteredData.length }}</span>&nbsp;{{ countLabel }}
        </TfoBadge>
        <div
          v-if="exportable"
          style="display:flex;gap:4px"
        >
          <TfoButton
            size="sm"
            :disabled="loading || filteredData.length === 0"
            @click="handleExportCSV"
          >
            <TfoIcon icon="carbon:download" /> CSV
          </TfoButton>
          <TfoButton
            size="sm"
            :disabled="loading || filteredData.length === 0"
            @click="handleExportJSON"
          >
            <TfoIcon icon="carbon:json-reference" /> JSON
          </TfoButton>
        </div>
        <slot name="header-extra-right" />
      </div>
    </template>

    <LoadingSpinner
      v-if="loading && filteredData.length === 0"
      :text="`Loading ${title.toLowerCase()}...`"
    />

    <DataTable
      v-else
      :columns="columns"
      :data="filteredData"
      :row-key="rowKey"
      :loading="loading"
      :striped="striped"
      :bordered="bordered"
      :bottom-bordered="bottomBordered"
      :single-line="singleLine"
      :single-column="singleColumn"
      :size="tableSize"
      :max-height="maxHeight"
      :min-height="minHeight"
      :scroll-x="scrollX"
      :pagination="pagination"
      :empty-icon="emptyIcon"
      :empty-title="emptyTitle"
      :empty-description="emptyDescription"
      :virtual-scroll="virtualScroll"
      :row-class-name="rowClassName"
      :row-props="rowProps"
      :clickable="clickable"
      @update:checked-row-keys="(keys) => emit('update:checked-row-keys', keys)"
      @update:expanded-row-keys="(keys) => emit('update:expanded-row-keys', keys)"
      @update:sorter="(sorter) => emit('update:sorter', sorter)"
      @update:filters="(filters) => emit('update:filters', filters)"
      @update:page="(page) => emit('update:page', page)"
      @update:page-size="(pageSize) => emit('update:page-size', pageSize)"
      @row-click="(row, index) => emit('row-click', row, index)"
    >
      <template
        v-if="$slots.empty"
        #empty
      >
        <slot name="empty" />
      </template>
      <template
        v-if="$slots['empty-action']"
        #empty-action
      >
        <slot name="empty-action" />
      </template>
    </DataTable>

    <slot name="footer" />
  </TfoCard>
</template>
