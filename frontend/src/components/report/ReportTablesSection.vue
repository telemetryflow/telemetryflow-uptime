<script setup lang="ts">
import ReportDataTable from './ReportDataTable.vue';
import type { ReportTableData } from '@/types/report';

interface Props {
  tables: ReportTableData[];
  title?: string;
  defaultExpanded?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  title: 'Tables',
  defaultExpanded: true,
});
</script>

<template>
  <div
    v-if="tables && tables.length > 0"
    class="grid"
  >
    <ReportDataTable
      v-for="(table, tIndex) in tables"
      :key="tIndex"
      :table="table"
      :table-index="tIndex"
      :default-expanded="defaultExpanded"
    />
  </div>
</template>
