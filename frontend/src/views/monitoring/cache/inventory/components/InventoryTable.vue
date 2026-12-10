<script setup lang="ts">
import { h, computed } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoVolumeBars from "@/platform/components/charts/TfoVolumeBars.vue";
import { createActionColumn } from "@/platform";
import { statusVariant, CACHE_ENGINES } from "../../shared/cacheEngine";
import { formatBytes } from "../../shared/cacheCharts";
import { useAppStore } from "@/store/app";
import type { InventoryRow } from "../useCacheInventory";

const props = withDefaults(defineProps<{ rows: InventoryRow[]; loading?: boolean }>(), {
  loading: false,
});
const emit = defineEmits<{ "row-click": [row: InventoryRow] }>();
const { t } = useI18n();
const appStore = useAppStore();

// Per-bar epoch-ms timestamps for the mini bar trend, interpolated across the
// active global time range (matches the Logs Patterns volume-cell tooltip).
function trendTimestamps(n: number): number[] {
  const { start, end } = appStore.globalTimeRange;
  return n > 1
    ? Array.from({ length: n }, (_, i) => start + ((end - start) * i) / (n - 1))
    : [start];
}

const typeVariant = (t: string): "info" | "warning" | "default" =>
  t === "redis" ? "warning" : t === "valkey" ? "info" : "default";

const memoryColor = (pct: number): string =>
  pct >= 90 ? "#ef4444" : pct >= 75 ? "#f59e0b" : "#16a34a";

const actionColumn = createActionColumn<InventoryRow>(
  [{ key: "view", label: t("monitoring.cache.actions.viewDetails"), icon: "carbon:magnify" }],
  (_key, row) => emit("row-click", row),
  { title: t("monitoring.cache.table.action") },
);

const columns = computed<DataTableColumns<InventoryRow>>(() => [
  {
    title: t("monitoring.cache.inventory.table.engine"),
    subtitle: t("monitoring.cache.inventory.table.cacheType"),
    key: "type",
    width: 120,
    render: (row) =>
      h(TfoBadge, { variant: typeVariant(row.type) }, () => [
        h(TfoIcon, { icon: CACHE_ENGINES[row.type].icon, size: 13 }),
        " ",
        CACHE_ENGINES[row.type].label,
      ]),
  },
  {
    title: t("monitoring.cache.inventory.table.name"),
    subtitle: t("monitoring.cache.inventory.table.instance"),
    key: "name",
    minWidth: 220,
    render: (row) =>
      h(
        "a",
        { class: "tfo-link", style: "cursor:pointer", onClick: () => emit("row-click", row) },
        row.name,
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
    title: t("monitoring.cache.table.status"),
    subtitle: t("monitoring.cache.table.health"),
    key: "status",
    width: 120,
    render: (row) => h(TfoBadge, { variant: statusVariant(row.status) }, () => row.status),
  },
  {
    title: t("monitoring.cache.inventory.table.memory"),
    subtitle: t("monitoring.cache.inventory.table.usedMax"),
    key: "memoryPct",
    width: 180,
    render: (row) =>
      h("div", { style: "display:flex;flex-direction:column;gap:3px" }, [
        h("div", { style: "height:6px;border-radius:3px;background:rgba(148,163,184,0.2);overflow:hidden" }, [
          h("div", {
            style: `height:100%;border-radius:3px;width:${Math.round(row.memoryPct)}%;background:${memoryColor(row.memoryPct)};transition:width 0.3s ease`,
          }),
        ]),
        h("span", { style: "font-size:11px;color:var(--n-text-color-3)" }, formatBytes(row.memoryBytes)),
      ]),
  },
  {
    title: t("monitoring.cache.inventory.table.hitRate"),
    subtitle: t("monitoring.cache.inventory.table.recentTrend"),
    key: "hitRate",
    width: 140,
    render: (row) =>
      row.hitRateSeries.length
        ? h("div", { style: "display:flex;align-items:center;gap:8px" }, [
            h(
              "div",
              { style: "width:70px" },
              h(TfoVolumeBars, {
                data: row.hitRateSeries,
                color: "#16a34a",
                richTooltip: true,
                unitLabel: "%",
                valueLabel: t("monitoring.cache.inventory.table.hitRate"),
                timestamps: trendTimestamps(row.hitRateSeries.length),
                height: 28,
                // The cell already shows the current hit-rate % to the right, so
                // suppress the bars' peak-magnitude label to avoid a double % (log
                // pattern design: mini bars + a single percentage).
                showPeakLabel: false,
              }),
            ),
            h("span", { style: "font-size:12px" }, `${row.hitRate.toFixed(1)}%`),
          ])
        : "—",
  },
  actionColumn,
]);
</script>

<template>
  <TfoDataTable
    :title="t('monitoring.cache.table.instancesTitle')"
    icon="carbon:data-table"
    :columns="columns"
    :data="props.rows"
    :loading="props.loading"
    :row-key="(row: InventoryRow) => row.id"
    :page-size="15"
    size="small"
    searchable
    :search-placeholder="t('monitoring.cache.inventory.searchPlaceholder')"
    exportable
    export-filename="cache-inventory"
    show-count
    :count-label="t('monitoring.cache.inventory.table.instance')"
    :scroll-x="1040"
  />
</template>
