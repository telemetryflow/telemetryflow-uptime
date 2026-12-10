<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";

interface KeyspaceRow {
  metric: string;
  current: string;
  peak: string;
}

const props = withDefaults(
  defineProps<{ rows: KeyspaceRow[]; loading?: boolean; title?: string; icon?: string }>(),
  { loading: false, title: undefined, icon: undefined },
);
const { t } = useI18n();

const columns = computed<DataTableColumns<KeyspaceRow>>(() => [
  {
    title: t("monitoring.cache.keyspace.metric"),
    subtitle: t("monitoring.cache.keyspace.metricCaption"),
    key: "metric",
    minWidth: 220,
  },
  {
    title: t("monitoring.cache.keyspace.current"),
    subtitle: t("monitoring.cache.keyspace.currentCaption"),
    key: "current",
    width: 110,
  },
  {
    title: t("monitoring.cache.keyspace.peak"),
    subtitle: t("monitoring.cache.keyspace.peakCaption"),
    key: "peak",
    width: 110,
  },
]);
</script>

<template>
  <TfoDataTable
    :title="props.title ?? t('monitoring.cache.keyspace.title')"
    :icon="props.icon ?? 'carbon:data-view-alt'"
    :columns="columns"
    :data="props.rows"
    :loading="props.loading"
    :row-key="(row: KeyspaceRow) => row.metric"
    size="small"
    searchable
    :search-placeholder="t('common.search')"
    exportable
    export-filename="cache-keyspace"
    show-count
    :count-label="t('monitoring.cache.keyspace.metric')"
    :scroll-x="440"
  />
</template>
