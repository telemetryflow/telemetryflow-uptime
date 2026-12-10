<script setup lang="ts">
// Service Traffic Map — East-west service traffic visualization.
// Static mock-data page (no backend dependency); demonstrates the TFO
// component standard: stat-panel-first, TfoSectionCard chart groups,
// TfoDataTable with TfoTableHeaderCell + timeCell.
import { computed, h, onMounted, ref, watch } from "vue";
import { storeToRefs } from "pinia";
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
} from "@/platform";
import { config } from "@/config";
import { useKubernetesStore, useAppStore } from "@/store";
import { getTrafficFlows } from "@/api/kubernetes-traffic";
import K8sFilterSection from "./shared/K8sFilterSection.vue";
import {
  ServiceFlowDetailDrawer,
  ServiceTrafficMapGraphSection,
} from "./service-traffic-map-components";

const { t } = useI18n();
const k8sStore = useKubernetesStore();
const appStore = useAppStore();

// ── Data (real backend: service-pair flows) ──────────────────────────────────
// Built from the same eBPF/mesh flow data as Traffic Analysis; the active
// cluster is owned by the shared kubernetes store.
interface ServiceTrafficRow {
  id: string;
  source: string;
  target: string;
  protocol: string;
  rps: number;
  errorRate: number;
  avgLatency: number;
  status: "healthy" | "degraded" | "down";
}

const { selectedClusterId } = storeToRefs(k8sStore);
const { globalTimeRange } = storeToRefs(appStore);
const trafficData = ref<ServiceTrafficRow[]>([]);
const loading = ref(false);

// ── Stat tiles (derived from real flow data, never hardcoded) ────────────────
const statDistinctServices = computed(
  () => new Set(filteredTrafficData.value.flatMap((r) => [r.source, r.target])).size,
);
const statConnections = computed(() => filteredTrafficData.value.length);
const statAvgErrorRate = computed(() => {
  const rows = filteredTrafficData.value;
  if (!rows.length) return 0;
  return Math.round((rows.reduce((s, r) => s + (r.errorRate || 0), 0) / rows.length) * 100) / 100;
});
const statAvgLatency = computed(() => {
  const rows = filteredTrafficData.value;
  if (!rows.length) return 0;
  return Math.round((rows.reduce((s, r) => s + (r.avgLatency || 0), 0) / rows.length) * 10) / 10;
});

function flowStatus(errorRate: number): ServiceTrafficRow["status"] {
  if (errorRate >= 5) return "down";
  if (errorRate >= 1) return "degraded";
  return "healthy";
}

async function loadFlows(): Promise<void> {
  if (!selectedClusterId.value) return;
  loading.value = true;
  try {
    const res = await getTrafficFlows({
      clusterId: selectedClusterId.value,
      limit: 100,
      from: new Date(globalTimeRange.value.start).toISOString(),
      to: new Date(globalTimeRange.value.end).toISOString(),
    });
    trafficData.value = res.items.map((f, i) => ({
      id: `${f.srcWorkload}->${f.dstWorkload}-${i}`,
      source: f.srcWorkload,
      target: f.dstWorkload,
      protocol: f.l7Protocol || f.protocol,
      rps: Math.round(f.requestRate * 10) / 10,
      errorRate: Math.round(f.errorRate * 100) / 100,
      avgLatency: Math.round(f.avgLatencyMs * 10) / 10,
      status: flowStatus(f.errorRate),
    }));
  } finally {
    loading.value = false;
  }
}

watch([selectedClusterId, globalTimeRange], () => void loadFlows(), { deep: true });
onMounted(async () => {
  if (!selectedClusterId.value) await k8sStore.loadClusters();
  else void loadFlows();
});

// Request-rate chart: the top service-pair flows ranked by current request rate
// (aggregated flows carry a current rate, not a per-minute series). Rendered as a
// ranked bar so the busiest east-west connections stand out, each bar tinted by
// its flow health (healthy / degraded / down).
// IMPORTANT — do NOT set `grid`, `legend`, `dataZoom` (or `tooltip`) here:
// TfoChart injects the standard TFO bottom stack (plot → x-axis → zoom slider →
// legend); overriding any of them re-stacks the elements and causes overlap.
const requestRateChartType = ref<"bar" | "line" | "area">("bar");
const requestRate = computed<EChartsOption>(() => {
  const top = [...trafficData.value].sort((a, b) => b.rps - a.rps).slice(0, 8);
  return {
    xAxis: {
      type: "category",
      data: top.map((r) => `${r.source} → ${r.target}`),
      axisLabel: { interval: 0, rotate: 24 },
    },
    yAxis: { type: "value" },
    series: [
      {
        name: t("monitoring.kubernetes.serviceTrafficMap.colRps"),
        type: "bar",
        barMaxWidth: 32,
        data: top.map((r) => ({
          value: r.rps,
          itemStyle: {
            color:
              r.status === "down" ? "#ef4444" : r.status === "degraded" ? "#f59e0b" : "#3b82f6",
          },
        })),
      },
    ],
  };
});

// ── Filters ─────────────────────────────────────────────────────────────────
// K8sFilterSection drives provider/region/cluster via the store.
// The page-specific source + status filters below narrow the mock data.
const selectedSource = ref<string | null>(null);
const selectedStatus = ref<string | null>(null);

const sourceOptions = computed(() =>
  [...new Set(trafficData.value.map((r) => r.source))].map((v) => ({ label: v, value: v })),
);

const statusOptions = computed(() => [
  { label: t("monitoring.kubernetes.serviceTrafficMap.statusActive"), value: "active" },
  { label: t("monitoring.kubernetes.serviceTrafficMap.statusError"), value: "error" },
]);

const filteredTrafficData = computed(() =>
  trafficData.value.filter(
    (r) =>
      (!selectedSource.value || r.source === selectedSource.value) &&
      (!selectedStatus.value ||
        (selectedStatus.value === "active"
          ? r.status === "healthy"
          : r.status === "degraded" || r.status === "down")),
  ),
);

function resetFilters() {
  selectedSource.value = null;
  selectedStatus.value = null;
  k8sStore.resetAllFilters();
}

// ── Columns ─────────────────────────────────────────────────────────────────

function statusTag(status: ServiceTrafficRow["status"]) {
  switch (status) {
    case "healthy": return { type: "success" as const, label: t("monitoring.kubernetes.shared.healthy") };
    case "degraded": return { type: "warning" as const, label: t("monitoring.kubernetes.shared.degraded") };
    case "down": return { type: "error" as const, label: t("monitoring.kubernetes.shared.down") };
  }
}

const columns = computed<DataTableColumns<ServiceTrafficRow>>(() => [
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.serviceTrafficMap.colSource"), caption: t("monitoring.kubernetes.serviceTrafficMap.colSourceSub") }),
    key: "source",
    minWidth: 180,
    sorter: "default" as const,
    defaultSortOrder: "ascend" as const,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.serviceTrafficMap.colTarget"), caption: t("monitoring.kubernetes.serviceTrafficMap.colTargetSub") }),
    key: "target",
    minWidth: 180,
    sorter: "default" as const,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.serviceTrafficMap.colProtocol"), caption: t("monitoring.kubernetes.serviceTrafficMap.colProtocolSub") }),
    key: "protocol",
    width: 130,
    align: "center" as const,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.serviceTrafficMap.colRps"), caption: t("monitoring.kubernetes.serviceTrafficMap.colRpsSub") }),
    key: "rps",
    width: 120,
    align: "right" as const,
    sorter: (a: ServiceTrafficRow, b: ServiceTrafficRow) => a.rps - b.rps,
    render: (row: ServiceTrafficRow) => `${row.rps}/s`,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.serviceTrafficMap.colErrorRate"), caption: t("monitoring.kubernetes.serviceTrafficMap.colErrorRateSub") }),
    key: "errorRate",
    width: 120,
    align: "right" as const,
    sorter: (a: ServiceTrafficRow, b: ServiceTrafficRow) => a.errorRate - b.errorRate,
    render: (row: ServiceTrafficRow) => `${row.errorRate.toFixed(1)}%`,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.serviceTrafficMap.colLatency"), caption: t("monitoring.kubernetes.serviceTrafficMap.colLatencySub") }),
    key: "avgLatency",
    width: 140,
    align: "right" as const,
    sorter: (a: ServiceTrafficRow, b: ServiceTrafficRow) => a.avgLatency - b.avgLatency,
    render: (row: ServiceTrafficRow) => `${row.avgLatency} ms`,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.shared.colStatus"), caption: t("monitoring.kubernetes.serviceTrafficMap.colStatusSub") }),
    key: "status",
    width: 120,
    align: "center" as const,
    render: (row: ServiceTrafficRow) => {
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
    render: (row: ServiceTrafficRow) =>
      h(TfoTableActions, {
        actions: [{ key: "view", icon: "magnify", label: t("monitoring.kubernetes.shared.viewDetails") }],
        onAction: () => openDetail(row),
      }),
  },
]);

const pagination = { pageSize: 20, showSizePicker: true, pageSizes: [10, 20, 50] };

// ── Detail drawer ────────────────────────────────────────────────────────────
const showDetailDrawer = ref(false);
const selectedFlow = ref<ServiceTrafficRow | null>(null);
function openDetail(row: ServiceTrafficRow) {
  selectedFlow.value = row;
  showDetailDrawer.value = true;
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.serviceTrafficMap.title')"
      :subtitle="t('monitoring.kubernetes.serviceTrafficMap.subtitle')"
      icon="carbon:network-3"
    />

    <div class="grid grid--stats">
      <TfoStatCard :label="t('monitoring.kubernetes.serviceTrafficMap.statTotalServices')" :value="statDistinctServices" icon="carbon:service-desk" accent="primary" />
      <TfoStatCard :label="t('monitoring.kubernetes.serviceTrafficMap.statConnections')" :value="statConnections" icon="carbon:connect" accent="info" />
      <TfoStatCard :label="t('monitoring.kubernetes.serviceTrafficMap.statErrorRate')" :value="statAvgErrorRate" format="percent" icon="carbon:warning-alt" accent="warning" />
      <TfoStatCard :label="t('monitoring.kubernetes.serviceTrafficMap.statLatency')" :value="statAvgLatency" format="ms" icon="carbon:timer" accent="success" />
    </div>

    <!-- Shared multi-tenant filter — provider/region/cluster -->
    <K8sFilterSection
      :fields="['provider', 'region', 'cluster']"
      :filtered-count="filteredTrafficData.length"
      :total-count="trafficData.length"
      @apply="() => {}"
      @reset="resetFilters"
    >
      <template #extra>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:network-3" />
            {{ t('monitoring.kubernetes.serviceTrafficMap.colSource') }}
          </label>
          <TfoSelect
            v-model:value="selectedSource"
            :options="sourceOptions"
            :placeholder="t('monitoring.kubernetes.serviceTrafficMap.allSources')"
            size="small"
            class="filter-select"
            clearable
            filterable
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="filter" />
            {{ t('monitoring.kubernetes.shared.colStatus') }}
          </label>
          <TfoSelect
            v-model:value="selectedStatus"
            :options="statusOptions"
            :placeholder="t('monitoring.kubernetes.serviceTrafficMap.allStatuses')"
            size="small"
            class="filter-select"
            clearable
            filterable
          />
        </div>
      </template>
    </K8sFilterSection>

    <TfoSectionCard
      :title="t('monitoring.kubernetes.serviceTrafficMap.chartsSection')"
      icon="carbon:chart-line"
    >
      <TfoChartPanel
        widget-id="K8S10138"
        signal="metrics"
        v-model:chart-type="requestRateChartType"
        icon="carbon:network-3"
        unit="req/s"
        :title="t('monitoring.kubernetes.serviceTrafficMap.requestRate')"
        :subtitle="t('monitoring.kubernetes.serviceTrafficMap.requestRateSubtitle')"
        :description="t('monitoring.kubernetes.serviceTrafficMap.requestRateDesc')"
        :option="requestRate"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </TfoSectionCard>

    <!-- The actual east-west service traffic MAP (service→service graph) -->
    <ServiceTrafficMapGraphSection :rows="filteredTrafficData" :loading="loading" />

    <TfoDataTable
      :title="t('monitoring.kubernetes.serviceTrafficMap.tableTitle')"
      icon="carbon:network-3"
      :columns="columns"
      :data="filteredTrafficData"
      :scroll-x="1070"
      :pagination="pagination"
      :row-key="(row: ServiceTrafficRow) => row.id"
      searchable
      :search-keys="['source', 'target', 'protocol']"
      show-count
      :count-label="t('common.items')"
      exportable
      export-filename="k8s-service-traffic-map"
    />

    <ServiceFlowDetailDrawer
      v-model:show="showDetailDrawer"
      :selected="selectedFlow"
    />
  </div>
</template>
