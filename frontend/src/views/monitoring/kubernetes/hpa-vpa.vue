<script setup lang="ts">
// HPA / VPA — Horizontal & Vertical Pod Autoscaler monitoring.
// Static mock-data page (no backend dependency); demonstrates the TFO
// component standard: stat-panel-first, TfoSectionCard chart groups,
// TfoDataTable with createActionColumn + timeCell.
import { computed, h, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import type { DataTableColumns } from "naive-ui";
import { NTag } from "naive-ui";
import {
  TfoPageHeader,
  TfoStatCard,
  TfoSectionCard,
  TfoChartPanel,
  TfoDataTable,
  TfoTableActions,
  TfoTableHeaderCell,
  TfoSelect,
  TfoIcon,
  TfoEmptyState,
  timeCell,
} from "@/platform";
import { config } from "@/config";
import { useKubernetesStore } from "@/store";
import K8sFilterSection from "./shared/K8sFilterSection.vue";
import { HpaVpaDetailDrawer, VpaTableSection } from "./hpa-vpa-components";
import type { HpaRow } from "./hpa-vpa-components";

const { t } = useI18n();
const k8sStore = useKubernetesStore();

// ── Mock data ───────────────────────────────────────────────────────────────

const hpaData = ref<HpaRow[]>(
  config.useMock ? [
    { id: "1", name: "api-gateway-hpa", namespace: "production", target: "api-gateway", metric: "cpu ≥ 80%", current: 62, desired: 4, min: 2, max: 10, lastScale: Date.now() - 900000, status: "ok" },
    { id: "2", name: "worker-hpa", namespace: "production", target: "background-worker", metric: "cpu ≥ 70%", current: 85, desired: 8, min: 3, max: 15, lastScale: Date.now() - 120000, status: "scaling" },
    { id: "3", name: "web-frontend-hpa", namespace: "staging", target: "web-frontend", metric: "memory ≥ 75%", current: 78, desired: 5, min: 2, max: 8, lastScale: Date.now() - 3600000, status: "ok" },
    { id: "4", name: "grpc-service-hpa", namespace: "production", target: "grpc-server", metric: "rps ≥ 1000", current: 1200, desired: 10, min: 3, max: 10, lastScale: Date.now() - 7200000, status: "maxed" },
    { id: "5", name: "redis-cache-hpa", namespace: "cache", target: "redis-proxy", metric: "cpu ≥ 60%", current: 45, desired: 3, min: 2, max: 6, lastScale: Date.now() - 86400000, status: "ok" },
    { id: "6", name: "celery-worker-hpa", namespace: "production", target: "celery", metric: "queueDepth ≥ 500", current: 800, desired: 12, min: 4, max: 20, lastScale: Date.now() - 300000, status: "scaling" },
  ] : [],
);

// True when there is at least one autoscaler to render. In live mode against a
// cluster with zero HPAs and no VPA CRD this is false, and every chart/table/
// stat degrades to a clean, structured empty state (never a bare hole).
const hasAutoscalers = computed(() => filteredHpaData.value.length > 0);

// Flat zero baseline — a valid, structured ECharts option used when there are no
// autoscalers, so the panel renders a clean zero line instead of an empty hole.
function flatBaselineOption(): EChartsOption {
  const now = Date.now();
  const step = 60000;
  const points = 60;
  const data = Array.from(
    { length: points },
    (_, i) => [now - (points - 1 - i) * step, 0] as [number, number],
  );
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value", min: 0, minInterval: 1 },
    tooltip: { trigger: "axis" },
    series: [
      {
        name: t("monitoring.kubernetes.hpaVpa.emptyTitle"),
        type: "line",
        showSymbol: false,
        data,
        itemStyle: { color: "#94a3b8" },
        lineStyle: { color: "#94a3b8" },
      },
    ],
  };
}

const scalingHistory = computed<EChartsOption>(() => {
  if (!hasAutoscalers.value) {
    return flatBaselineOption();
  }
  const now = Date.now();
  const step = 60000;
  const points = 60;
  const gen = (base: number, amp: number) =>
    Array.from({ length: points }, (_, i) => {
      const v = base + Math.sin(i / 5) * amp + (Math.random() - 0.5) * amp * 0.5;
      return [now - (points - 1 - i) * step, Math.max(0, Math.round(v))];
    });
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value", minInterval: 1 },
    tooltip: { trigger: "axis" },
    series: [
      { name: t("monitoring.kubernetes.hpaVpa.seriesApiGateway"), type: "line", smooth: true, showSymbol: false, data: gen(4, 2), itemStyle: { color: "#3b82f6" } },
      { name: t("monitoring.kubernetes.hpaVpa.seriesWorker"), type: "line", smooth: true, showSymbol: false, data: gen(8, 3), itemStyle: { color: "#22c55e" } },
      { name: t("monitoring.kubernetes.hpaVpa.seriesGrpc"), type: "line", smooth: true, showSymbol: false, data: gen(10, 0), itemStyle: { color: "#f59e0b" } },
    ],
  };
});

const cpuUtilization = computed<EChartsOption>(() => {
  if (!hasAutoscalers.value) {
    return flatBaselineOption();
  }
  const now = Date.now();
  const step = 60000;
  const points = 60;
  const gen = (base: number, amp: number) =>
    Array.from({ length: points }, (_, i) => {
      const v = base + Math.sin(i / 4) * amp + (Math.random() - 0.5) * amp * 0.6;
      return [now - (points - 1 - i) * step, Math.max(0, Math.min(100, Math.round(v)))];
    });
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value", max: 100 },
    tooltip: { trigger: "axis" },
    series: [
      { name: t("monitoring.kubernetes.hpaVpa.seriesApiGateway"), type: "line", smooth: true, showSymbol: false, areaStyle: { opacity: 0.08 }, data: gen(62, 15), itemStyle: { color: "#3b82f6" } },
      { name: t("monitoring.kubernetes.hpaVpa.seriesWorker"), type: "line", smooth: true, showSymbol: false, areaStyle: { opacity: 0.08 }, data: gen(85, 8), itemStyle: { color: "#22c55e" } },
    ],
  };
});

// ── Filters ─────────────────────────────────────────────────────────────────
// K8sFilterSection drives provider/region/cluster/namespace via the store.
// The page-specific status filter below narrows the mock data further.
const selectedStatus = ref<string | null>(null);

const statusOptions = computed(() => [
  { label: t("monitoring.kubernetes.hpaVpa.statusOk"), value: "ok" },
  { label: t("monitoring.kubernetes.hpaVpa.statusScaling"), value: "scaling" },
  { label: t("monitoring.kubernetes.hpaVpa.statusMaxed"), value: "maxed" },
  { label: t("monitoring.kubernetes.hpaVpa.statusBlocked"), value: "blocked" },
]);

const filteredHpaData = computed(() =>
  hpaData.value.filter(
    (h) =>
      (!k8sStore.selectedNamespace || h.namespace === k8sStore.selectedNamespace) &&
      (!selectedStatus.value || h.status === selectedStatus.value),
  ),
);

function resetFilters() {
  selectedStatus.value = null;
  k8sStore.resetAllFilters();
}

// ── Columns ─────────────────────────────────────────────────────────────────

function statusTag(status: HpaRow["status"]) {
  switch (status) {
    case "ok": return { type: "success" as const, label: t("monitoring.kubernetes.hpaVpa.statusOk") };
    case "scaling": return { type: "info" as const, label: t("monitoring.kubernetes.hpaVpa.statusScaling") };
    case "maxed": return { type: "warning" as const, label: t("monitoring.kubernetes.hpaVpa.statusMaxed") };
    case "blocked": return { type: "error" as const, label: t("monitoring.kubernetes.hpaVpa.statusBlocked") };
  }
}

const columns = computed<DataTableColumns<HpaRow>>(() => [
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.hpaVpa.colName"), caption: t("monitoring.kubernetes.shared.colNameSub") }),
    key: "name",
    minWidth: 200,
    sorter: "default" as const,
    defaultSortOrder: "ascend" as const,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.shared.colNamespace"), caption: t("monitoring.kubernetes.shared.colNamespaceSub") }),
    key: "namespace",
    width: 140,
    sorter: "default" as const,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.hpaVpa.colTarget"), caption: t("monitoring.kubernetes.hpaVpa.colTargetSub") }),
    key: "target",
    width: 180,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.hpaVpa.colMetric"), caption: t("monitoring.kubernetes.hpaVpa.colMetricSub") }),
    key: "metric",
    width: 140,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.hpaVpa.colCurrent"), caption: t("monitoring.kubernetes.hpaVpa.colCurrentSub") }),
    key: "current",
    width: 100,
    align: "center" as const,
    sorter: (a: HpaRow, b: HpaRow) => a.current - b.current,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.hpaVpa.colReplicas"), caption: t("monitoring.kubernetes.hpaVpa.colReplicasSub") }),
    key: "desired",
    width: 130,
    align: "center" as const,
    render: (row: HpaRow) => `${row.desired} / ${row.min}–${row.max}`,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.hpaVpa.colLastScale"), caption: t("monitoring.kubernetes.hpaVpa.colLastScaleSub") }),
    key: "lastScale",
    width: 160,
    render: (row: HpaRow) => timeCell(row.lastScale),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.shared.colStatus"), caption: t("monitoring.kubernetes.hpaVpa.colStatusSub") }),
    key: "status",
    width: 120,
    align: "center" as const,
    render: (row: HpaRow) => {
      const s = statusTag(row.status);
      return h(NTag, { type: s.type, size: "small", bordered: false }, () => s.label);
    },
  },
  {
    title: t("monitoring.kubernetes.shared.actions"),
    key: "actions",
    width: 80,
    align: "center" as const,
    fixed: "right" as const,
    render: (row: HpaRow) =>
      h(TfoTableActions, {
        actions: [{ key: "view", icon: "magnify", label: t("monitoring.kubernetes.shared.viewDetails") }],
        onAction: () => openDetail(row),
      }),
  },
]);

const pagination = { pageSize: 20, showSizePicker: true, pageSizes: [10, 20, 50] };

// ── Detail drawer ─────────────────────────────────────────────────────────────

const showDrawer = ref(false);
const selected = ref<HpaRow | null>(null);

function openDetail(row: HpaRow) {
  selected.value = row;
  showDrawer.value = true;
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.hpaVpa.title')"
      :subtitle="t('monitoring.kubernetes.hpaVpa.subtitle')"
      icon="carbon:meter"
    />

    <div class="grid grid--stats">
      <TfoStatCard :label="t('monitoring.kubernetes.hpaVpa.statTotal')" :value="filteredHpaData.length" icon="carbon:meter" accent="primary" />
      <TfoStatCard :label="t('monitoring.kubernetes.hpaVpa.statScaling')" :value="filteredHpaData.filter((h) => h.status === 'scaling').length" icon="carbon:arrow-up" accent="info" />
      <TfoStatCard :label="t('monitoring.kubernetes.hpaVpa.statMaxed')" :value="filteredHpaData.filter((h) => h.status === 'maxed').length" icon="carbon:warning-alt" accent="warning" />
      <TfoStatCard :label="t('monitoring.kubernetes.hpaVpa.statBlocked')" :value="filteredHpaData.filter((h) => h.status === 'blocked').length" icon="carbon:close-outline" accent="error" />
    </div>

    <!-- Shared multi-tenant filter — provider/region/cluster/namespace -->
    <K8sFilterSection
      :fields="['provider', 'region', 'cluster', 'namespace', 'pod']"
      :filtered-count="filteredHpaData.length"
      :total-count="hpaData.length"
      @apply="() => {}"
      @reset="resetFilters"
    >
      <template #extra>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="filter" />
            {{ t('monitoring.kubernetes.shared.colStatus') }}
          </label>
          <TfoSelect
            v-model:value="selectedStatus"
            :options="statusOptions"
            :placeholder="t('monitoring.kubernetes.shared.colStatus')"
            size="small"
            class="filter-select"
            clearable
            filterable
          />
        </div>
      </template>
    </K8sFilterSection>

    <!-- No standalone "no autoscalers" banner here: the Scaling Trends charts
         render a clean flat-zero baseline and the HPA/VPA tables carry their own
         empty states, so a separate banner above the section is redundant. -->
    <TfoSectionCard
      :title="t('monitoring.kubernetes.hpaVpa.chartsSection')"
      icon="carbon:chart-line"
    >
      <div class="grid grid--2">
        <TfoChartPanel
          widget-id="K8S10140"
          signal="metrics"
          icon="carbon:meter"
          unit=""
          :title="t('monitoring.kubernetes.hpaVpa.replicaHistory')"
          :subtitle="t('monitoring.kubernetes.hpaVpa.replicaHistorySub')"
          :description="t('monitoring.kubernetes.hpaVpa.replicaHistory')"
          :option="scalingHistory"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10141"
          signal="metrics"
          icon="carbon:chip"
          unit="%"
          :title="t('monitoring.kubernetes.hpaVpa.cpuUtilization')"
          :subtitle="t('monitoring.kubernetes.hpaVpa.cpuUtilizationSub')"
          :description="t('monitoring.kubernetes.hpaVpa.cpuUtilization')"
          :option="cpuUtilization"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
    </TfoSectionCard>

    <TfoDataTable
      :title="t('monitoring.kubernetes.hpaVpa.tableTitle')"
      icon="carbon:meter"
      :columns="columns"
      :data="filteredHpaData"
      :scroll-x="1150"
      :pagination="pagination"
      :row-key="(row: HpaRow) => row.id"
      searchable
      :search-keys="['name', 'namespace', 'target']"
      show-count
      :count-label="t('common.items')"
      exportable
      export-filename="k8s-hpa-vpa"
      empty-icon="carbon:scale"
      :empty-title="t('monitoring.kubernetes.hpaVpa.emptyTitle')"
      :empty-description="t('monitoring.kubernetes.hpaVpa.emptyBody')"
    />

    <!-- VerticalPodAutoscaler datatable — mirrors the HPA table above, adapted
         to real VPA recommendation fields. Owns its own detail drawer. -->
    <VpaTableSection :namespace-filter="k8sStore.selectedNamespace" />

    <HpaVpaDetailDrawer
      v-model:show="showDrawer"
      :selected="selected"
    />
  </div>
</template>
