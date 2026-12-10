<script setup lang="ts">
/**
 * SIN Service List Section — datatable SIN30001. Trace-first discovered
 * services with RED metrics + dependency counts. Real fields only; missing
 * values render as "—".
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { createActionColumn } from "@/platform";
import { getServiceIcon, getServiceColor } from "@/utils/serviceIcons";
import { getExportFilename } from "@/utils/export";
import type { ServiceNode, ServiceStatus } from "@/api/service-intelligence";

const props = defineProps<{
  services: ServiceNode[];
  loading: boolean;
  isInfra: (s: ServiceNode) => boolean;
  dependencyCount: (s: ServiceNode) => number;
}>();

const emit = defineEmits<{
  "row-click": [row: ServiceNode];
  "open-slo": [row: ServiceNode];
}>();

const { t } = useI18n();

const DASH_COLOR = "#475569";

type BadgeVariant = "success" | "warning" | "error" | "default";

function statusVariant(status: ServiceStatus): BadgeVariant {
  const map: Record<ServiceStatus, BadgeVariant> = {
    healthy: "success",
    degraded: "warning",
    unhealthy: "error",
    unknown: "default",
  };
  return map[status] || "default";
}

const columns = computed<DataTableColumns<ServiceNode>>(() => [
  {
    title: t("monitoring.serviceIntelligence.column.service"),
    subtitle: t("monitoring.serviceIntelligence.columnSub.service"),
    key: "name",
    width: 220,
    sorter: "default",
    render(row) {
      return h(
        "div",
        { style: { display: "flex", alignItems: "center", gap: "8px" } },
        [
          h(TfoIcon, {
            icon: getServiceIcon(row.name, row.type),
            style: {
              fontSize: "16px",
              flexShrink: 0,
              color: getServiceColor(row.name, row.type),
            },
          }),
          h("div", { style: { minWidth: 0 } }, [
            h(
              "div",
              {
                style: {
                  fontWeight: 600,
                  fontSize: "13px",
                  lineHeight: "18px",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                },
              },
              row.displayName || row.name,
            ),
            h(
              "div",
              { style: { fontSize: "11px", color: "#94a3b8", lineHeight: "16px" } },
              `${row.type} · ${row.namespace}`,
            ),
          ]),
        ],
      );
    },
  },
  {
    title: t("monitoring.serviceIntelligence.statusLabel"),
    subtitle: t("monitoring.serviceIntelligence.columnSub.status"),
    key: "status",
    width: 110,
    sorter: "default",
    render(row) {
      return h(
        TfoBadge,
        { variant: statusVariant(row.status) },
        { default: () => row.status },
      );
    },
  },
  {
    title: t("monitoring.serviceIntelligence.typeLabel"),
    subtitle: t("monitoring.serviceIntelligence.columnSub.type"),
    key: "type",
    width: 120,
    sorter: "default",
    render(row) {
      const color = getServiceColor(row.name, row.type);
      return h(
        "div",
        { style: { display: "flex", alignItems: "center", gap: "6px" } },
        [
          h(TfoIcon, {
            icon: getServiceIcon(row.name, row.type),
            style: { fontSize: "14px", color, flexShrink: 0 },
          }),
          h("span", { style: { fontSize: "13px" } }, row.type),
        ],
      );
    },
  },
  {
    title: t("monitoring.serviceIntelligence.namespaceLabel"),
    subtitle: t("monitoring.serviceIntelligence.columnSub.namespace"),
    key: "namespace",
    width: 140,
    sorter: "default",
  },
  {
    title: t("monitoring.serviceIntelligence.environmentLabel"),
    subtitle: t("monitoring.serviceIntelligence.columnSub.environment"),
    key: "environment",
    width: 130,
    sorter: "default",
  },
  {
    title: t("monitoring.serviceIntelligence.column.reqMin"),
    subtitle: t("monitoring.serviceIntelligence.columnSub.reqMin"),
    key: "metrics.requestRate",
    width: 100,
    sorter: (a, b) => a.metrics.requestRate - b.metrics.requestRate,
    render(row) {
      if (props.isInfra(row)) return h("span", { style: { color: DASH_COLOR } }, "—");
      const rate = row.metrics.requestRate;
      if (!rate) return h("span", { style: { color: DASH_COLOR } }, "—");
      return h("span", `${rate}`);
    },
  },
  {
    title: t("monitoring.serviceIntelligence.column.errorPct"),
    subtitle: t("monitoring.serviceIntelligence.columnSub.errorPct"),
    key: "metrics.errorRate",
    width: 100,
    sorter: (a, b) => a.metrics.errorRate - b.metrics.errorRate,
    render(row) {
      if (props.isInfra(row)) return h("span", { style: { color: DASH_COLOR } }, "—");
      const rate = row.metrics.errorRate;
      const color = rate > 5 ? "#ef4444" : rate > 1 ? "#f59e0b" : "#10b981";
      return h("span", { style: { color, fontWeight: 600 } }, `${rate}%`);
    },
  },
  {
    title: t("monitoring.serviceIntelligence.column.p99"),
    subtitle: t("monitoring.serviceIntelligence.columnSub.p99"),
    key: "metrics.p99Latency",
    width: 100,
    sorter: (a, b) => a.metrics.p99Latency - b.metrics.p99Latency,
    render(row) {
      const p99 = row.metrics.p99Latency;
      if (!p99) return h("span", { style: { color: DASH_COLOR } }, "—");
      const color = p99 > 500 ? "#ef4444" : p99 > 200 ? "#f59e0b" : "#10b981";
      return h("span", { style: { color, fontWeight: 600 } }, `${p99}`);
    },
  },
  {
    title: t("monitoring.serviceIntelligence.column.dependencies"),
    subtitle: t("monitoring.serviceIntelligence.columnSub.dependencies"),
    key: "dependencies",
    width: 90,
    sorter: (a, b) => props.dependencyCount(a) - props.dependencyCount(b),
    render(row) {
      const count = props.dependencyCount(row);
      if (!count) return h("span", { style: { color: DASH_COLOR } }, "—");
      return h("span", `${count}`);
    },
  },
  createActionColumn<ServiceNode>(
    [
      {
        key: "view",
        icon: "carbon:magnify",
        label: t("monitoring.serviceIntelligence.viewDetails"),
      },
      {
        key: "slo",
        icon: "carbon:meter-alt",
        label: t("monitoring.serviceIntelligence.slo.action"),
      },
    ],
    (key, row) => {
      if (key === "view") emit("row-click", row);
      else if (key === "slo") emit("open-slo", row);
    },
    { title: t("monitoring.serviceIntelligence.action") },
  ),
]);
</script>

<template>
  <TfoDataTable
    :title="t('monitoring.serviceIntelligence.servicesTitle')"
    :subtitle="t('monitoring.serviceIntelligence.servicesSubtitle')"
    icon="carbon:intent-request-active"
    show-count
    :count-label="t('monitoring.serviceIntelligence.servicesCountLabel')"
    searchable
    :search-placeholder="t('monitoring.serviceIntelligence.searchPlaceholder')"
    exportable
    :export-filename="getExportFilename('service-intelligence')"
    :columns="columns"
    :data="services"
    :loading="loading"
    :row-key="(row: ServiceNode) => row.id"
    :scroll-x="1200"
    clickable
    size="small"
    @row-click="(row: ServiceNode) => emit('row-click', row)"
  />
</template>
