<script setup lang="ts">
// Resource Topology — Cluster resource allocation overview.
// Static mock-data page (no backend dependency); demonstrates the TFO
// component standard: stat-panel-first, TfoSectionCard chart groups,
// TfoDataTable with TfoTableHeaderCell + timeCell.
import { computed, h, onMounted, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import type { DataTableColumns } from "naive-ui";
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
import { SERIES_COLORS } from "@/platform/charts/chart-colors";
import { useKubernetesStore } from "@/store";
import { getResourceTopology } from "@/api/kubernetes-state";
import K8sFilterSection from "./shared/K8sFilterSection.vue";
import {
  ResourceDetailDrawer,
  ResourceTopologyGraphSection,
} from "./resource-topology-components";

const { t } = useI18n();
const k8sStore = useKubernetesStore();

// ── Data (real backend: per-workload resource footprint) ─────────────────────
// `node` holds the workload label (name); `namespace`/`kind`/`status` add
// context. The active cluster is owned by the shared kubernetes store.
interface ResourceRow {
  id: string;
  node: string; // workload name
  namespace: string;
  kind: string;
  status: "healthy" | "degraded" | "unhealthy";
  cpuRequests: number;
  cpuLimits: number;
  memRequests: number;
  memLimits: number;
  podCount: number;
  utilization: number;
}

const { selectedClusterId } = storeToRefs(k8sStore);
const resourceData = ref<ResourceRow[]>([]);
const loading = ref(false);

async function loadResources(): Promise<void> {
  if (!selectedClusterId.value) return;
  loading.value = true;
  try {
    const items = await getResourceTopology(selectedClusterId.value);
    resourceData.value = items.map((w) => ({
      id: w.id,
      node: w.name,
      namespace: w.namespace,
      kind: w.kind,
      status: w.status,
      cpuRequests: w.cpuRequests,
      cpuLimits: w.cpuLimits,
      memRequests: w.memRequests,
      memLimits: w.memLimits,
      podCount: w.podCount,
      utilization: w.utilization,
    }));
  } finally {
    loading.value = false;
  }
}

watch(selectedClusterId, () => void loadResources());
onMounted(async () => {
  if (!selectedClusterId.value) await k8sStore.loadClusters();
  else void loadResources();
});

// ── Charts — per-namespace resource allocation bars ───────────────────────────
// The resource-topology endpoint returns an instantaneous per-workload snapshot
// (no time series). A time x-axis is therefore wrong here — a single-timestamp
// bar on a `type:'time'` axis has no inferable band width and renders invisible
// (looks empty / not animated). Instead we render a CATEGORY axis with one bar
// per namespace (distinct x values, colored, properly animated), which is the
// natural view of the snapshot. When the backend exposes history, switch to a
// time axis with multiple buckets.
function namespaceTotals(pick: (r: ResourceRow) => number): [string, number][] {
  const totals = new Map<string, number>();
  for (const r of resourceData.value) {
    totals.set(r.namespace, (totals.get(r.namespace) ?? 0) + (pick(r) || 0));
  }
  return [...totals.entries()].sort((a, b) => b[1] - a[1]); // largest first
}

function allocationOption(pick: (r: ResourceRow) => number): EChartsOption {
  const entries = namespaceTotals(pick);
  return {
    xAxis: {
      type: "category" as const,
      data: entries.map(([ns]) => ns),
      axisLabel: { interval: 0, rotate: entries.length > 6 ? 30 : 0 },
    },
    yAxis: { type: "value" as const },
    series: [
      {
        type: "bar" as const,
        barMaxWidth: 48,
        data: entries.map(([, v], i) => ({
          value: Math.round(v),
          itemStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length] as string },
        })),
      },
    ],
  };
}

const cpuAllocation = computed<EChartsOption>(() =>
  allocationOption((r) => r.cpuRequests),
);

const memoryAllocation = computed<EChartsOption>(() =>
  allocationOption((r) => r.memRequests),
);

// ── Filters ─────────────────────────────────────────────────────────────────
// K8sFilterSection drives provider/region/cluster via the store.
// The page-specific node + utilization filters below narrow the mock data.
const selectedNode = ref<string | null>(null);
const selectedUtilization = ref<string | null>(null);

const nodeOptions = computed(() =>
  [...new Set(resourceData.value.map((r) => r.node))].map((v) => ({ label: v, value: v })),
);

const utilizationOptions = computed(() => [
  { label: t("monitoring.kubernetes.resourceTopology.utilHigh"), value: "high" },
  { label: t("monitoring.kubernetes.resourceTopology.utilMedium"), value: "medium" },
  { label: t("monitoring.kubernetes.resourceTopology.utilLow"), value: "low" },
]);

function matchesUtilization(u: number, sel: string | null): boolean {
  if (!sel) return true;
  if (sel === "high") return u >= 80;
  if (sel === "medium") return u >= 50 && u < 80;
  return u < 50;
}

const filteredResourceData = computed(() =>
  resourceData.value.filter(
    (r) =>
      (!selectedNode.value || r.node === selectedNode.value) &&
      matchesUtilization(r.utilization, selectedUtilization.value),
  ),
);

function resetFilters() {
  selectedNode.value = null;
  selectedUtilization.value = null;
  k8sStore.resetAllFilters();
}

// ── Columns ─────────────────────────────────────────────────────────────────

const columns = computed<DataTableColumns<ResourceRow>>(() => [
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.resourceTopology.colNode"), caption: t("monitoring.kubernetes.resourceTopology.colNodeSub") }),
    key: "node",
    minWidth: 200,
    sorter: "default" as const,
    defaultSortOrder: "ascend" as const,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.resourceTopology.colCpuRequests"), caption: t("monitoring.kubernetes.resourceTopology.colCpuRequestsSub") }),
    key: "cpuRequests",
    width: 150,
    align: "right" as const,
    sorter: (a: ResourceRow, b: ResourceRow) => a.cpuRequests - b.cpuRequests,
    render: (row: ResourceRow) => `${row.cpuRequests}m`,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.resourceTopology.colCpuLimits"), caption: t("monitoring.kubernetes.resourceTopology.colCpuLimitsSub") }),
    key: "cpuLimits",
    width: 140,
    align: "right" as const,
    sorter: (a: ResourceRow, b: ResourceRow) => a.cpuLimits - b.cpuLimits,
    render: (row: ResourceRow) => `${row.cpuLimits}m`,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.resourceTopology.colMemRequests"), caption: t("monitoring.kubernetes.resourceTopology.colMemRequestsSub") }),
    key: "memRequests",
    width: 150,
    align: "right" as const,
    sorter: (a: ResourceRow, b: ResourceRow) => a.memRequests - b.memRequests,
    render: (row: ResourceRow) => `${row.memRequests} Mi`,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.resourceTopology.colMemLimits"), caption: t("monitoring.kubernetes.resourceTopology.colMemLimitsSub") }),
    key: "memLimits",
    width: 140,
    align: "right" as const,
    sorter: (a: ResourceRow, b: ResourceRow) => a.memLimits - b.memLimits,
    render: (row: ResourceRow) => `${row.memLimits} Mi`,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.resourceTopology.colPodCount"), caption: t("monitoring.kubernetes.resourceTopology.colPodCountSub") }),
    key: "podCount",
    width: 120,
    align: "center" as const,
    sorter: (a: ResourceRow, b: ResourceRow) => a.podCount - b.podCount,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.resourceTopology.colUtilization"), caption: t("monitoring.kubernetes.resourceTopology.colUtilizationSub") }),
    key: "utilization",
    width: 140,
    align: "center" as const,
    sorter: (a: ResourceRow, b: ResourceRow) => a.utilization - b.utilization,
    render: (row: ResourceRow) => `${row.utilization}%`,
  },
  {
    title: t("monitoring.kubernetes.shared.actions"),
    key: "actions",
    width: 80,
    align: "center" as const,
    fixed: "right" as const,
    render: (row: ResourceRow) =>
      h(TfoTableActions, {
        actions: [{ key: "view", icon: "magnify", label: t("monitoring.kubernetes.shared.viewDetails") }],
        onAction: () => openDetail(row),
      }),
  },
]);

const pagination = { pageSize: 20, showSizePicker: true, pageSizes: [10, 20, 50] };

// ── Stat tiles (derived from real data, never hardcoded) ─────────────────────
// cpuRequests is millicores, memRequests is Mi, podCount is a raw count.
const statCpuCores = computed(() =>
  Math.round(filteredResourceData.value.reduce((s, r) => s + (r.cpuRequests || 0), 0) / 1000),
);
const statMemoryGi = computed(() =>
  Math.round(filteredResourceData.value.reduce((s, r) => s + (r.memRequests || 0), 0) / 1024),
);
const statPodTotal = computed(() =>
  filteredResourceData.value.reduce((s, r) => s + (r.podCount || 0), 0),
);

// ── Detail drawer ────────────────────────────────────────────────────────────
const showDetailDrawer = ref(false);
const selectedWorkload = ref<ResourceRow | null>(null);
function openDetail(row: ResourceRow) {
  selectedWorkload.value = row;
  showDetailDrawer.value = true;
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.resourceTopology.title')"
      :subtitle="t('monitoring.kubernetes.resourceTopology.subtitle')"
      icon="carbon:network-4"
    />

    <div class="grid grid--stats">
      <TfoStatCard :label="t('monitoring.kubernetes.resourceTopology.statTotalNodes')" :value="filteredResourceData.length" icon="carbon:cloud" accent="primary" />
      <TfoStatCard :label="t('monitoring.kubernetes.resourceTopology.statCpu')" :value="statCpuCores" icon="carbon:chip" accent="info" />
      <TfoStatCard :label="t('monitoring.kubernetes.resourceTopology.statMemory')" :value="statMemoryGi" icon="carbon:memory" accent="success" />
      <TfoStatCard :label="t('monitoring.kubernetes.resourceTopology.statPodCapacity')" :value="statPodTotal" icon="carbon:cube" accent="warning" />
    </div>

    <!-- Shared multi-tenant filter — provider/region/cluster -->
    <K8sFilterSection
      :fields="['provider', 'region', 'cluster']"
      :filtered-count="filteredResourceData.length"
      :total-count="resourceData.length"
      @apply="() => {}"
      @reset="resetFilters"
    >
      <template #extra>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:cloud" />
            {{ t('monitoring.kubernetes.resourceTopology.colNode') }}
          </label>
          <TfoSelect
            v-model:value="selectedNode"
            :options="nodeOptions"
            :placeholder="t('monitoring.kubernetes.shared.allNodes')"
            size="small"
            class="filter-select"
            clearable
            filterable
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:meter" />
            {{ t('monitoring.kubernetes.resourceTopology.filterUtilization') }}
          </label>
          <TfoSelect
            v-model:value="selectedUtilization"
            :options="utilizationOptions"
            :placeholder="t('monitoring.kubernetes.resourceTopology.allUtilization')"
            size="small"
            class="filter-select"
            clearable
            filterable
          />
        </div>
      </template>
    </K8sFilterSection>

    <TfoSectionCard
      :title="t('monitoring.kubernetes.resourceTopology.chartsSection')"
      icon="carbon:chart-bar"
    >
      <div class="grid grid--2">
        <TfoChartPanel
          widget-id="K8S10121"
          signal="metrics"
          icon="carbon:chip"
          unit="m"
          chart-type="bar"
          :title="t('monitoring.kubernetes.resourceTopology.cpuAllocation')"
          :subtitle="t('monitoring.kubernetes.resourceTopology.cpuAllocationSubtitle')"
          :description="t('monitoring.kubernetes.resourceTopology.cpuAllocation')"
          :option="cpuAllocation"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10122"
          signal="metrics"
          icon="carbon:memory"
          unit="Mi"
          chart-type="bar"
          :title="t('monitoring.kubernetes.resourceTopology.memoryAllocation')"
          :subtitle="t('monitoring.kubernetes.resourceTopology.memoryAllocationSubtitle')"
          :description="t('monitoring.kubernetes.resourceTopology.memoryAllocation')"
          :option="memoryAllocation"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
    </TfoSectionCard>

    <!-- The actual resource TOPOLOGY (Cluster → Namespace → Workload graph) -->
    <ResourceTopologyGraphSection :rows="filteredResourceData" :loading="loading" />

    <TfoDataTable
      :title="t('monitoring.kubernetes.resourceTopology.tableTitle')"
      icon="carbon:network-4"
      :columns="columns"
      :data="filteredResourceData"
      :scroll-x="1120"
      :pagination="pagination"
      :row-key="(row: ResourceRow) => row.id"
      searchable
      :search-keys="['node']"
      show-count
      :count-label="t('common.items')"
      exportable
      export-filename="k8s-resource-topology"
    />

    <ResourceDetailDrawer
      v-model:show="showDetailDrawer"
      :selected="selectedWorkload"
    />
  </div>
</template>
