<script setup lang="ts">
// VpaTableSection — VerticalPodAutoscaler datatable. Self-contained section that
// mirrors the HPA datatable on hpa-vpa.vue exactly (TfoDataTable header with
// title/subtitle/icon, show-count, searchable, exportable, adaptive :scroll-x =
// real column-width sum, TfoTableHeaderCell two-line headers via column
// `subtitle`, createActionColumn action column, timeCell for the time column,
// opaque fixed action background) — adapted to real VPA fields. Owns its own
// detail drawer (VpaDetailDrawer) with the same parity as the HPA drawer.
import { computed, h, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import { NTag } from "naive-ui";
import { TfoDataTable, createActionColumn, timeCell } from "@/platform";
import { config } from "@/config";
import VpaDetailDrawer from "./VpaDetailDrawer.vue";
import type { VpaRow } from "./types";

const props = defineProps<{
  // Namespace filter shared with the page (drives both HPA + VPA tables).
  namespaceFilter?: string | null;
}>();

const { t } = useI18n();

// Mock VPA data — only in mock mode; live mode returns [] (no fabricated rows).
// Shapes follow the real autoscaling.k8s.io VerticalPodAutoscaler recommendation
// surface (targetRef, updateMode, per-resource target + lowerBound/upperBound).
const vpaData = ref<VpaRow[]>(
  config.useMock
    ? [
        { id: "1", name: "api-gateway-vpa", namespace: "production", target: "Deployment/api-gateway", updateMode: "Auto", cpuTarget: "500m", cpuLower: "250m", cpuUpper: "1000m", memTarget: "512Mi", memLower: "256Mi", memUpper: "1Gi", lastUpdate: Date.now() - 600000, status: "applied" },
        { id: "2", name: "worker-vpa", namespace: "production", target: "Deployment/background-worker", updateMode: "Recreate", cpuTarget: "750m", cpuLower: "400m", cpuUpper: "1500m", memTarget: "1Gi", memLower: "512Mi", memUpper: "2Gi", lastUpdate: Date.now() - 180000, status: "applied" },
        { id: "3", name: "web-frontend-vpa", namespace: "staging", target: "Deployment/web-frontend", updateMode: "Initial", cpuTarget: "300m", cpuLower: "150m", cpuUpper: "600m", memTarget: "384Mi", memLower: "192Mi", memUpper: "768Mi", lastUpdate: Date.now() - 3600000, status: "recommended" },
        { id: "4", name: "grpc-service-vpa", namespace: "production", target: "StatefulSet/grpc-server", updateMode: "Off", cpuTarget: "1200m", cpuLower: "800m", cpuUpper: "2000m", memTarget: "2Gi", memLower: "1Gi", memUpper: "4Gi", lastUpdate: Date.now() - 7200000, status: "off" },
        { id: "5", name: "redis-cache-vpa", namespace: "cache", target: "StatefulSet/redis-proxy", updateMode: "Auto", cpuTarget: "250m", cpuLower: "100m", cpuUpper: "500m", memTarget: "768Mi", memLower: "512Mi", memUpper: "1Gi", lastUpdate: Date.now() - 86400000, status: "applied" },
        { id: "6", name: "celery-worker-vpa", namespace: "production", target: "Deployment/celery", updateMode: "Recreate", cpuTarget: "900m", cpuLower: "500m", cpuUpper: "1800m", memTarget: "1536Mi", memLower: "768Mi", memUpper: "3Gi", lastUpdate: Date.now() - 240000, status: "blocked" },
      ]
    : [],
);

const filteredVpaData = computed(() =>
  vpaData.value.filter(
    (v) => !props.namespaceFilter || v.namespace === props.namespaceFilter,
  ),
);

function statusTag(status: VpaRow["status"]) {
  switch (status) {
    case "applied": return { type: "success" as const, label: t("monitoring.kubernetes.hpaVpa.vpaStatusApplied") };
    case "recommended": return { type: "info" as const, label: t("monitoring.kubernetes.hpaVpa.vpaStatusRecommended") };
    case "off": return { type: "warning" as const, label: t("monitoring.kubernetes.hpaVpa.vpaStatusOff") };
    case "blocked": return { type: "error" as const, label: t("monitoring.kubernetes.hpaVpa.vpaStatusBlocked") };
  }
}

function updateModeLabel(mode: VpaRow["updateMode"]): string {
  switch (mode) {
    case "Off": return t("monitoring.kubernetes.hpaVpa.updateModeOff");
    case "Initial": return t("monitoring.kubernetes.hpaVpa.updateModeInitial");
    case "Recreate": return t("monitoring.kubernetes.hpaVpa.updateModeRecreate");
    case "Auto": return t("monitoring.kubernetes.hpaVpa.updateModeAuto");
  }
}

// Column widths sum to the :scroll-x value (adaptive horizontal scroll):
// 200+140+200+120+110+150+110+150+160+120 + 80 (action) = 1540.
const columns = computed<DataTableColumns<VpaRow>>(() => [
  {
    title: t("monitoring.kubernetes.hpaVpa.colVpaName"),
    subtitle: t("monitoring.kubernetes.shared.colNameSub"),
    key: "name",
    width: 200,
    sorter: "default" as const,
    defaultSortOrder: "ascend" as const,
  },
  {
    title: t("monitoring.kubernetes.shared.colNamespace"),
    subtitle: t("monitoring.kubernetes.shared.colNamespaceSub"),
    key: "namespace",
    width: 140,
    sorter: "default" as const,
  },
  {
    title: t("monitoring.kubernetes.hpaVpa.colTarget"),
    subtitle: t("monitoring.kubernetes.hpaVpa.colTargetRefSub"),
    key: "target",
    width: 200,
  },
  {
    title: t("monitoring.kubernetes.hpaVpa.colUpdateMode"),
    subtitle: t("monitoring.kubernetes.hpaVpa.colUpdateModeSub"),
    key: "updateMode",
    width: 120,
    align: "center" as const,
    render: (row: VpaRow) => updateModeLabel(row.updateMode),
  },
  {
    title: t("monitoring.kubernetes.hpaVpa.colCpuTarget"),
    subtitle: t("monitoring.kubernetes.hpaVpa.colCpuTargetSub"),
    key: "cpuTarget",
    width: 110,
    align: "center" as const,
  },
  {
    title: t("monitoring.kubernetes.hpaVpa.colCpuBounds"),
    subtitle: t("monitoring.kubernetes.hpaVpa.colCpuBoundsSub"),
    key: "cpuBounds",
    width: 150,
    align: "center" as const,
    render: (row: VpaRow) => `${row.cpuLower} – ${row.cpuUpper}`,
  },
  {
    title: t("monitoring.kubernetes.hpaVpa.colMemTarget"),
    subtitle: t("monitoring.kubernetes.hpaVpa.colMemTargetSub"),
    key: "memTarget",
    width: 110,
    align: "center" as const,
  },
  {
    title: t("monitoring.kubernetes.hpaVpa.colMemBounds"),
    subtitle: t("monitoring.kubernetes.hpaVpa.colMemBoundsSub"),
    key: "memBounds",
    width: 150,
    align: "center" as const,
    render: (row: VpaRow) => `${row.memLower} – ${row.memUpper}`,
  },
  {
    title: t("monitoring.kubernetes.hpaVpa.colVpaLastUpdate"),
    subtitle: t("monitoring.kubernetes.hpaVpa.colVpaLastUpdateSub"),
    key: "lastUpdate",
    width: 160,
    render: (row: VpaRow) => timeCell(row.lastUpdate),
  },
  {
    title: t("monitoring.kubernetes.shared.colStatus"),
    subtitle: t("monitoring.kubernetes.hpaVpa.colVpaStatusSub"),
    key: "status",
    width: 120,
    align: "center" as const,
    render: (row: VpaRow) => {
      const s = statusTag(row.status);
      return h(NTag, { type: s.type, size: "small", bordered: false }, () => s.label);
    },
  },
  createActionColumn<VpaRow>(
    [{ key: "view", icon: "magnify", label: t("monitoring.kubernetes.shared.viewDetails") }],
    (_key, row) => openDetail(row),
    { width: 80, title: t("monitoring.kubernetes.shared.actions") },
  ),
]);

const pagination = { pageSize: 20, showSizePicker: true, pageSizes: [10, 20, 50] };

// ── Detail drawer ────────────────────────────────────────────────────────────
const showDrawer = ref(false);
const selected = ref<VpaRow | null>(null);

function openDetail(row: VpaRow) {
  selected.value = row;
  showDrawer.value = true;
}
</script>

<template>
  <TfoDataTable
    :title="t('monitoring.kubernetes.hpaVpa.vpaTableTitle')"
    :subtitle="t('monitoring.kubernetes.hpaVpa.vpaTableSubtitle')"
    icon="carbon:scale"
    :columns="columns"
    :data="filteredVpaData"
    :scroll-x="1540"
    :pagination="pagination"
    :row-key="(row: VpaRow) => row.id"
    searchable
    :search-keys="['name', 'namespace', 'target']"
    show-count
    :count-label="t('common.items')"
    exportable
    export-filename="k8s-vpa"
    empty-icon="carbon:scale"
    :empty-title="t('monitoring.kubernetes.hpaVpa.vpaEmptyTitle')"
    :empty-description="t('monitoring.kubernetes.hpaVpa.vpaEmptyBody')"
  />

  <VpaDetailDrawer
    v-model:show="showDrawer"
    :selected="selected"
  />
</template>
