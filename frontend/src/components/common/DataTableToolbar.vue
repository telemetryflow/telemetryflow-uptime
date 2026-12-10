<script setup lang="ts">
import { ref } from 'vue';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import TfoButton from '@/platform/components/buttons/TfoButton.vue';

interface Props {
  searchPlaceholder?: string;
  showGridView?: boolean;
  showExport?: boolean;
  exportFilename?: string;
  exportData?: any[];
  exportColumns?: { key: string; title: string }[];
}

const props = withDefaults(defineProps<Props>(), {
  searchPlaceholder: 'Search...',
  showGridView: true,
  showExport: true,
  exportFilename: 'export',
  exportData: () => [],
  exportColumns: () => [],
});

const emit = defineEmits<{
  'update:search': [value: string];
  'update:viewMode': [mode: 'table' | 'grid'];
}>();

const searchQuery = ref('');
const viewMode = ref<'table' | 'grid'>('table');

function handleSearchInput(value: string) {
  searchQuery.value = value;
  emit('update:search', value);
}

function handleViewModeChange(mode: 'table' | 'grid') {
  viewMode.value = mode;
  emit('update:viewMode', mode);
}

function exportToCSV() {
  if (!props.exportData.length || !props.exportColumns.length) return;

  const headers = props.exportColumns.map(col => col.title);
  const rows = props.exportData.map(item =>
    props.exportColumns.map(col => {
      const value = item[col.key];
      return typeof value === 'string' && value.includes(',') ? `"${value}"` : value;
    })
  );

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.join(','))
  ].join('\n');

  downloadFile(csvContent, `${props.exportFilename}.csv`, 'text/csv');
}

function exportToJSON() {
  if (!props.exportData.length) return;

  const jsonContent = JSON.stringify(props.exportData, null, 2);
  downloadFile(jsonContent, `${props.exportFilename}.json`, 'application/json');
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
</script>

<template>
  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:16px">
    <!-- Search -->
    <n-input
      :value="searchQuery"
      :placeholder="searchPlaceholder"
      clearable
      size="small"
      style="width:200px"
      @update:value="handleSearchInput"
    >
      <template #prefix>
        <TfoIcon icon="carbon:search" />
      </template>
    </n-input>

    <!-- Filters Slot -->
    <slot name="filters" />

    <!-- View Mode & Export -->
    <div style="display:flex;gap:4px">
      <TfoButton
        v-if="showGridView"
        :variant="viewMode === 'grid' ? 'primary' : 'secondary'"
        size="sm"
        @click="handleViewModeChange('grid')"
      >
        <TfoIcon icon="carbon:grid" /> Grid
      </TfoButton>
      <TfoButton
        :variant="viewMode === 'table' ? 'primary' : 'secondary'"
        size="sm"
        @click="handleViewModeChange('table')"
      >
        <TfoIcon icon="carbon:list" /> Table
      </TfoButton>
      <TfoButton
        v-if="showExport"
        variant="ghost"
        size="sm"
        @click="exportToCSV"
      >
        <TfoIcon icon="carbon:download" /> CSV
      </TfoButton>
      <TfoButton
        v-if="showExport"
        variant="ghost"
        size="sm"
        @click="exportToJSON"
      >
        <TfoIcon icon="carbon:code" /> JSON
      </TfoButton>
    </div>
  </div>
</template>
