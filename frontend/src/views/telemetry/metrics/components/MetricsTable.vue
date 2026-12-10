<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import { TfoDataTable } from "@/platform";
import type { MetricRow } from "../useMetricsData";

interface Props {
  columns: DataTableColumns<MetricRow>;
  data: MetricRow[];
  loading: boolean;
  pagination: Record<string, unknown>;
}
defineProps<Props>();

const emit = defineEmits<{
  "row-select": [name: string];
}>();

const { t } = useI18n();
</script>

<template>
  <TfoDataTable
    :title="t('telemetry.metrics.availableMetrics')"
    icon="chart-line"
    :columns="columns"
    :data="data"
    :row-key="(row: MetricRow) => row.name"
    :loading="loading"
    :pagination="pagination"
    :scroll-x="980"
    searchable
    :search-placeholder="t('telemetry.metrics.filterMetrics')"
    :search-columns="['name', 'type', 'category', 'unit', 'description']"
    exportable
    export-filename="available-metrics"
    show-count
    :count-label="t('telemetry.metrics.countLabel')"
    clickable
    empty-icon="data-base"
    :empty-title="t('telemetry.metrics.noMetricsFound')"
    :empty-description="t('telemetry.metrics.noMetricsFoundDesc')"
    @row-click="(row: MetricRow) => emit('row-select', row.name)"
  />
</template>
