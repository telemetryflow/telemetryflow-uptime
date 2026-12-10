<script setup lang="ts">
import { h, computed } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import { createActionColumn } from "@/platform";
import type { MockCacheInstance } from "@/mocks/cache-monitoring-data";
import { statusVariant } from "../cacheEngine";

const props = withDefaults(
  defineProps<{ instances: MockCacheInstance[]; loading?: boolean; title?: string; icon?: string }>(),
  { loading: false, title: undefined, icon: "carbon:data-table" },
);

const emit = defineEmits<{ "row-click": [id: string] }>();
const { t } = useI18n();

const actionColumn = createActionColumn<MockCacheInstance>(
  [{ key: "view", label: t("monitoring.cache.actions.viewDetails"), icon: "carbon:magnify" }],
  (_key, row) => emit("row-click", row.id),
  { title: t("monitoring.cache.table.action") },
);

const columns = computed<DataTableColumns<MockCacheInstance>>(() => [
  {
    title: t("monitoring.cache.table.instanceCol"),
    subtitle: t("monitoring.cache.table.displayName"),
    key: "displayName",
    minWidth: 220,
    render: (row) =>
      h(
        "a",
        { class: "tfo-link", style: "cursor:pointer", onClick: () => emit("row-click", row.id) },
        row.displayName,
      ),
  },
  {
    title: t("monitoring.cache.table.host"),
    subtitle: t("monitoring.cache.table.endpoint"),
    key: "host",
    width: 160,
    render: (row) => `${row.host}:${row.port}`,
  },
  {
    title: t("monitoring.cache.table.version"),
    subtitle: t("monitoring.cache.table.engineBuild"),
    key: "version",
    width: 150,
  },
  {
    title: t("monitoring.cache.table.mode"),
    subtitle: t("monitoring.cache.table.topology"),
    key: "mode",
    width: 130,
    render: (row) => h(TfoBadge, { variant: "default" }, () => row.mode),
  },
  {
    title: t("monitoring.cache.table.maxMemory"),
    subtitle: t("monitoring.cache.table.configured"),
    key: "maxmemory",
    width: 130,
  },
  {
    title: t("monitoring.cache.table.status"),
    subtitle: t("monitoring.cache.table.health"),
    key: "status",
    width: 120,
    render: (row) => h(TfoBadge, { variant: statusVariant(row.status) }, () => row.status),
  },
  actionColumn,
]);
</script>

<template>
  <TfoDataTable
    :title="props.title ?? t('monitoring.cache.table.instancesTitle')"
    :icon="props.icon"
    :columns="columns"
    :data="props.instances"
    :loading="props.loading"
    :row-key="(row: MockCacheInstance) => row.id"
    size="small"
    searchable
    :search-placeholder="t('monitoring.cache.overview.searchPlaceholder')"
    exportable
    export-filename="cache-instances"
    show-count
    :count-label="t('monitoring.cache.table.instanceCol')"
    :scroll-x="1010"
  />
</template>
