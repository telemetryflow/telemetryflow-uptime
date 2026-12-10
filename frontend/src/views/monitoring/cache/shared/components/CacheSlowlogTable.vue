<script setup lang="ts">
import { h, computed } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import TfoEmptyState from "@/platform/components/empty-state/TfoEmptyState.vue";
import type { MockRedisSlowlogEntry } from "@/mocks/cache-monitoring-data";
import { timeCell } from "@/platform";

const props = withDefaults(
  defineProps<{ entries: MockRedisSlowlogEntry[]; loading?: boolean }>(),
  { loading: false },
);
const { t } = useI18n();

function durationVariant(us: number): "error" | "warning" | "default" {
  if (us >= 150000) return "error";
  if (us >= 75000) return "warning";
  return "default";
}

const columns = computed<DataTableColumns<MockRedisSlowlogEntry>>(() => [
  {
    title: t("monitoring.cache.slowlog.when"),
    subtitle: t("monitoring.cache.slowlog.whenCaption"),
    key: "timestamp",
    width: 150,
    render: (row) => timeCell(row.timestamp),
  },
  {
    title: t("monitoring.cache.slowlog.command"),
    subtitle: t("monitoring.cache.slowlog.commandCaption"),
    key: "command",
    width: 130,
    render: (row) => h(TfoBadge, { variant: "info" }, () => row.command),
  },
  {
    title: t("monitoring.cache.slowlog.arguments"),
    subtitle: t("monitoring.cache.slowlog.argumentsCaption"),
    key: "args",
    minWidth: 220,
  },
  {
    title: t("monitoring.cache.slowlog.duration"),
    subtitle: t("monitoring.cache.slowlog.durationCaption"),
    key: "durationUs",
    width: 130,
    render: (row) =>
      h(TfoBadge, { variant: durationVariant(row.durationUs) }, () => `${(row.durationUs / 1000).toFixed(1)} ms`),
  },
  {
    title: t("monitoring.cache.slowlog.client"),
    subtitle: t("monitoring.cache.slowlog.clientCaption"),
    key: "clientAddr",
    width: 150,
  },
]);
</script>

<template>
  <TfoEmptyState
    v-if="!props.loading && props.entries.length === 0"
    icon="carbon:hourglass"
    :title="t('monitoring.cache.slowlog.emptyTitle')"
    :description="t('monitoring.cache.slowlog.emptyDescription')"
  />
  <TfoDataTable
    v-else
    :title="t('monitoring.cache.slowlog.title')"
    icon="carbon:hourglass"
    :columns="columns"
    :data="props.entries"
    :loading="props.loading"
    :row-key="(row: MockRedisSlowlogEntry) => row.id"
    size="small"
    searchable
    :search-placeholder="t('common.search')"
    exportable
    export-filename="cache-slowlog"
    show-count
    :count-label="t('monitoring.cache.slowlog.command')"
    :scroll-x="780"
  />
</template>
