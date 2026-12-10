<script setup lang="ts">
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { createActionColumn, TfoIcon } from "@/platform";
import { getExportFilename } from "@/utils/export";
import type { ServiceDependency } from "@/api/service-map";

/**
 * HTTP Service Map — dependency (edge) datatable.
 * One row per HTTP-family dependency. Full TfoDataTable standard:
 * title/subtitle headers, adaptive scroll-x, searchable + exportable,
 * createActionColumn (magnify → open dependency detail).
 */
interface HttpEdgeRow extends ServiceDependency {
  sourceName: string;
  targetName: string;
}

const props = defineProps<{
  dependencies: ServiceDependency[];
  serviceNameById: Map<string, string>;
}>();

const emit = defineEmits<{
  "dependency-selected": [dependency: ServiceDependency];
}>();

const { t } = useI18n();

const rows = computed<HttpEdgeRow[]>(() =>
  props.dependencies.map((d: ServiceDependency) => ({
    ...d,
    sourceName: props.serviceNameById.get(d.sourceServiceId) || d.sourceServiceId,
    targetName: props.serviceNameById.get(d.targetServiceId) || d.targetServiceId,
  })),
);

// Column widths sum → adaptive scroll-x (real sum, not padded).
const SCROLL_X = 200 + 200 + 140 + 110 + 100 + 120 + 110 + 110 + 80; // = 1170

const columns = computed<DataTableColumns<HttpEdgeRow>>(() => [
  {
    title: t("monitoring.serviceMap.http.col.source"),
    subtitle: t("monitoring.serviceMap.http.colSub.source"),
    key: "sourceName",
    width: 200,
    sorter: "default",
    render(row: HttpEdgeRow) {
      return h("div", { style: { display: "flex", alignItems: "center", gap: "6px" } }, [
        h(TfoIcon, { icon: "carbon:arrow-right", style: { fontSize: "13px", color: "#64748b" } }),
        h("span", { style: { fontSize: "13px", fontWeight: 600 } }, row.sourceName),
      ]);
    },
  },
  {
    title: t("monitoring.serviceMap.http.col.target"),
    subtitle: t("monitoring.serviceMap.http.colSub.target"),
    key: "targetName",
    width: 200,
    sorter: "default",
    render(row: HttpEdgeRow) {
      return h("span", { style: { fontSize: "13px", fontWeight: 600 } }, row.targetName);
    },
  },
  {
    title: t("monitoring.serviceMap.http.col.protocol"),
    subtitle: t("monitoring.serviceMap.http.colSub.protocol"),
    key: "protocol",
    width: 140,
    sorter: "default",
    render(row: HttpEdgeRow) {
      return h(NTag, { size: "small", round: true, type: "info", bordered: false }, { default: () => row.protocol });
    },
  },
  {
    title: t("monitoring.serviceMap.http.col.requestRate"),
    subtitle: t("monitoring.serviceMap.http.colSub.requestRate"),
    key: "requestRate",
    width: 110,
    sorter: (a: HttpEdgeRow, b: HttpEdgeRow) => a.requestRate - b.requestRate,
    render(row: HttpEdgeRow) {
      if (!row.requestRate) return h("span", { style: { color: "#475569" } }, "—");
      return h("span", `${row.requestRate}`);
    },
  },
  {
    title: t("monitoring.serviceMap.http.col.errorRate"),
    subtitle: t("monitoring.serviceMap.http.colSub.errorRate"),
    key: "errorRate",
    width: 100,
    sorter: (a: HttpEdgeRow, b: HttpEdgeRow) => a.errorRate - b.errorRate,
    render(row: HttpEdgeRow) {
      const rate = row.errorRate;
      const color = rate > 5 ? "#ef4444" : rate > 1 ? "#f59e0b" : "#10b981";
      return h("span", { style: { color, fontWeight: 600 } }, `${rate}%`);
    },
  },
  {
    title: t("monitoring.serviceMap.http.col.avgLatency"),
    subtitle: t("monitoring.serviceMap.http.colSub.avgLatency"),
    key: "avgLatency",
    width: 120,
    sorter: (a: HttpEdgeRow, b: HttpEdgeRow) => a.avgLatency - b.avgLatency,
    render(row: HttpEdgeRow) {
      if (!row.avgLatency) return h("span", { style: { color: "#475569" } }, "—");
      return h("span", `${row.avgLatency} ms`);
    },
  },
  {
    title: t("monitoring.serviceMap.http.col.p99Latency"),
    subtitle: t("monitoring.serviceMap.http.colSub.p99Latency"),
    key: "p99Latency",
    width: 110,
    sorter: (a: HttpEdgeRow, b: HttpEdgeRow) => a.p99Latency - b.p99Latency,
    render(row: HttpEdgeRow) {
      const p99 = row.p99Latency;
      if (!p99) return h("span", { style: { color: "#475569" } }, "—");
      const color = p99 > 500 ? "#ef4444" : p99 > 200 ? "#f59e0b" : "#10b981";
      return h("span", { style: { color, fontWeight: 600 } }, `${p99} ms`);
    },
  },
  {
    title: t("monitoring.serviceMap.http.col.health"),
    subtitle: t("monitoring.serviceMap.http.colSub.health"),
    key: "isHealthy",
    width: 110,
    sorter: (a: HttpEdgeRow, b: HttpEdgeRow) => Number(a.isHealthy) - Number(b.isHealthy),
    render(row: HttpEdgeRow) {
      return h(
        NTag,
        { size: "small", round: true, type: row.isHealthy ? "success" : "error", bordered: false },
        {
          default: () =>
            row.isHealthy
              ? t("monitoring.serviceMap.status.healthy")
              : t("monitoring.serviceMap.status.unhealthy"),
        },
      );
    },
  },
  createActionColumn<HttpEdgeRow>(
    [{ key: "view", icon: "carbon:magnify", label: t("monitoring.serviceMap.viewDetails") }],
    (key: string, row: HttpEdgeRow) => {
      if (key === "view") emit("dependency-selected", row);
    },
    { title: t("monitoring.serviceMap.action") },
  ),
]);
</script>

<template>
  <!-- datatableId: SVM30002 -->
  <TfoDataTable
    :title="t('monitoring.serviceMap.http.tableTitle')"
    :subtitle="t('monitoring.serviceMap.http.tableSubtitle')"
    icon="carbon:api"
    show-count
    :count-label="t('monitoring.serviceMap.http.tableCountLabel')"
    searchable
    :search-placeholder="t('monitoring.serviceMap.http.searchPlaceholder')"
    exportable
    :export-filename="getExportFilename('http-service-map')"
    :columns="columns"
    :data="rows"
    :row-key="(row: HttpEdgeRow) => row.id"
    :scroll-x="SCROLL_X"
    clickable
    size="small"
    @row-click="(row: HttpEdgeRow) => emit('dependency-selected', row)"
  />
</template>
