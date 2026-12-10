<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoDataTable } from "@/platform";
import type { DataTableColumns } from "naive-ui";

interface Props {
  columns: DataTableColumns<any>;
  data: any[];
  loading: boolean;
  pagination: object;
}

withDefaults(defineProps<Props>(), { loading: false });

const { t } = useI18n();

const emit = defineEmits<{
  "update:page": [page: number];
  "update:page-size": [pageSize: number];
}>();
</script>

<template>
  <div class="table-content">
    <TfoDataTable
      :title="t('telemetry.correlations.correlatedEventsSnapshot')"
      :columns="columns"
      :data="data"
      :row-key="(row: any) => row.id"
      :loading="loading"
      :scroll-x="1100"
      :pagination="pagination"
      striped
      exportable
      export-filename="correlated-events"
      searchable
      :search-placeholder="t('telemetry.correlations.searchEvents')"
      :search-columns="['description', 'service', 'traceId']"
      show-count
      :count-label="t('telemetry.correlations.events')"
      empty-icon="data-structured"
      :empty-title="t('telemetry.correlations.noCorrelatedEvents')"
      :empty-description="t('telemetry.correlations.adjustTimeRangeOrFilters')"
      @update:page="(p: number) => emit('update:page', p)"
      @update:page-size="(ps: number) => emit('update:page-size', ps)"
    />
  </div>
</template>
