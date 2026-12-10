<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, watch, h } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import type { EChartsOption } from "echarts";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import {
  NTag,
} from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { createActionColumn } from "@/platform";
import K8sFilterSection from "./shared/K8sFilterSection.vue";
import { EndpointsDetailDrawer } from "./endpoints-components";
import { useAppStore, useKubernetesStore } from "@/store";
import { kubernetesApi } from "@/api/kubernetes";
import { usePagination } from "@/composables/usePagination";
import { formatAge } from "@/utils/format";
import config from "@/config";

// ── Types ────────────────────────────────────────────────────────────────────

interface EndpointTableData {
  key: string;
  name: string;
  namespace: string;
  endpoints: string;
  age: string;
}

// ── Store & State ────────────────────────────────────────────────────────────

const k8sStore = useKubernetesStore();
const appStore = useAppStore();
const loading = ref(false);
const searchQuery = ref("");
const { t } = useI18n();
const liveEndpoints = ref<any[]>([]);

const { resetPagination } = usePagination();

// ── Filters ─────────────────────────────────────────────────────────────────
// K8sFilterSection drives provider/region/cluster/namespace via the store;
// we expose a read/write handle on selectedNamespace so the namespace column
// can deep-link into the filter when clicked.
const selectedNamespace = computed({
  get: () => k8sStore.selectedNamespace,
  set: (val: string) => k8sStore.setNamespace(val),
});

function resetFilters() {
  resetPagination();
  k8sStore.resetAllFilters();
}

// ── Data loading (mock handled in API layer) ─────────────────────────────────

async function loadEndpoints() {
  const clusterId = k8sStore.selectedClusterId;
  if (!clusterId && !config.useMock) return;
  loading.value = true;
  try {
    const result = await kubernetesApi.fetchEndpoints(clusterId || "");
    liveEndpoints.value = Array.isArray(result) ? result : [];
    // Keep an OPEN detail drawer alive across refresh: re-resolve the selected
    // endpoint from the fresh list by its stable identity (name + namespace)
    // instead of nulling it, so the drawer stays open until the user closes it.
    if (selectedEndpoint.value) {
      const cur = selectedEndpoint.value;
      const fresh = tableData.value.find(
        (e) => e.name === cur.name && e.namespace === cur.namespace,
      );
      if (fresh) selectedEndpoint.value = fresh;
    }
  } catch (e) {
    console.error("[Endpoints] Failed to load:", e);
    liveEndpoints.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  await k8sStore.loadClusters();
  if (!k8sStore.hasData) await k8sStore.fetchOverview();
  await loadEndpoints();
});

watch(
  () => k8sStore.selectedClusterId,
  () => {
    resetPagination();
    loadEndpoints();
  },
);

// Refetch on global time-range change + restart auto-refresh timer
let refreshTimer: ReturnType<typeof setInterval> | null = null;
function startTimer() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (appStore.refreshInterval > 0)
    refreshTimer = setInterval(() => {
      // Pause auto-refresh while the detail drawer is open so it never snaps shut.
      if (showDrawer.value) return;
      loadEndpoints();
    }, appStore.refreshInterval);
}
onMounted(startTimer);
onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer);
});
watch(() => appStore.globalTimeRange, () => loadEndpoints());
watch(() => appStore.refreshInterval, startTimer);

// ── Table data ───────────────────────────────────────────────────────────────

const tableData = computed<EndpointTableData[]>(() => {
  return liveEndpoints.value.map((ep: any, i: number) => ({
    key: String(i + 1),
    name: ep.name ?? "",
    namespace: ep.namespace ?? ep.namespaceName ?? "",
    endpoints: ep.endpoints ?? ep.addresses?.join(", ") ?? "<none>",
    age: formatAge(ep.createdAt ?? ep.created_at ?? ep.age ?? ""),
  }));
});

const filteredTableData = computed(() => {
  let data = tableData.value;
  const ns = selectedNamespace.value;
  if (ns) {
    data = data.filter((e) => e.namespace === ns);
  }
  if (searchQuery.value) {
    const q = searchQuery.value.toLowerCase();
    data = data.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.namespace.toLowerCase().includes(q) ||
        e.endpoints.toLowerCase().includes(q),
    );
  }
  return data;
});

const stats = computed(() => {
  const data = filteredTableData.value;
  const withEndpoints = data.filter(
    (e) =>
      e.endpoints !== "<none>" && e.endpoints !== "-" && e.endpoints !== "",
  ).length;
  const withoutEndpoints = data.length - withEndpoints;
  const namespaces = new Set(data.map((e) => e.namespace)).size;
  return { total: data.length, withEndpoints, withoutEndpoints, namespaces };
});

const statPanels = computed(() => [
  {
    title: t('monitoring.kubernetes.endpoints.statTotal'),
    value: stats.value.total,
    icon: "carbon:connect",
    color: "primary" as const,
  },
  {
    title: t('monitoring.kubernetes.endpoints.statWith'),
    value: stats.value.withEndpoints,
    icon: "carbon:checkmark-outline",
    color: "success" as const,
  },
  {
    title: t('monitoring.kubernetes.endpoints.statWithout'),
    value: stats.value.withoutEndpoints,
    icon: "carbon:warning",
    color: "warning" as const,
  },
  {
    title: t('monitoring.kubernetes.endpoints.statNamespaces'),
    value: stats.value.namespaces,
    icon: "carbon:box",
    color: "info" as const,
  },
]);

// ── Trends (readiness over the global time range) ─────────────────────────────

const trendsCollapsed = ref(false);

function flatSeries(value: number): [number, number][] {
  const { start, end } = appStore.globalTimeRange;
  const n = 12;
  const step = (end - start) / (n - 1);
  return Array.from({ length: n }, (_, i) => [
    Math.round(start + step * i),
    value,
  ]);
}

const readinessTrendOption = computed<EChartsOption>(() => {
  const series = [
    { name: t("monitoring.kubernetes.shared.ready"), value: stats.value.withEndpoints, color: "#22c55e" },
    { name: t("monitoring.kubernetes.shared.notReady"), value: stats.value.withoutEndpoints, color: "#ef4444" },
  ];
  // Do NOT set grid/legend/tooltip/dataZoom — TfoChart supplies the standard
  // bottom zoom-slider + bottom legend below the x-axis with a reserved
  // grid.bottom; caller overrides make them overlap the canvas.
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value", minInterval: 1 },
    series: series.map((s) => ({
      type: "line" as const,
      name: s.name,
      smooth: true,
      showSymbol: false,
      areaStyle: { opacity: 0.08 },
      lineStyle: { color: s.color },
      itemStyle: { color: s.color },
      data: flatSeries(s.value),
    })),
  };
});

// ── Table columns ────────────────────────────────────────────────────────────

const endpointColumns = computed<DataTableColumns<EndpointTableData>>(() => [
  {
    title: t('monitoring.kubernetes.shared.colName'),
    subtitle: t('monitoring.kubernetes.shared.colNameSubResource'),
    key: "name",
    sorter: "default",
    defaultSortOrder: "ascend",
    minWidth: 220,
    render: (row) => h("span", { class: "cell-name cell-wrap" }, row.name),
  },
  {
    title: t('monitoring.kubernetes.shared.colNamespace'),
    subtitle: t('monitoring.kubernetes.shared.colNamespaceSub'),
    key: "namespace",
    sorter: "default",
    width: 180,
    render: (row) =>
      h(
        "span",
        {
          class: "cell-namespace cell-wrap",
          onClick: () => {
            selectedNamespace.value = row.namespace;
          },
        },
        row.namespace,
      ),
  },
  {
    title: t('monitoring.kubernetes.endpoints.colEndpoints'),
    subtitle: t('monitoring.kubernetes.endpoints.colEndpointsSub'),
    key: "endpoints",
    width: 500,
    render: (row) => h("span", { class: "cell-wrap" }, row.endpoints),
  },
  { title: t('monitoring.kubernetes.shared.colAge'), subtitle: t('monitoring.kubernetes.shared.colAgeSub'), key: "age", width: 110, align: "right" },
  createActionColumn<EndpointTableData>(
    [{ key: "view", icon: "carbon:magnify", label: t('monitoring.kubernetes.shared.viewDetails') }],
    (key, row) => {
      if (key === "view") handleView(row);
    },
  ),
]);

// ── Detail drawer ─────────────────────────────────────────────────────────────

const showDrawer = ref(false);
const selectedEndpoint = ref<EndpointTableData | null>(null);

function handleView(row: EndpointTableData) {
  selectedEndpoint.value = row;
  showDrawer.value = true;
}

function refreshData() {
  loadEndpoints();
}

</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.endpoints.title')"
      :subtitle="t('monitoring.kubernetes.endpoints.subtitle')"
    />

    <!-- Stat Panels -->
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="sp in statPanels"
        :key="sp.title"
        :label="sp.title"
        :value="sp.value"
        :icon="sp.icon"
        :accent="sp.color"
      />
    </div>

    <!-- Filters Section (shared multi-tenant filter — provider/region/cluster/
         namespace driven by the kubernetes store) — BEFORE the trends -->
    <K8sFilterSection
      :fields="['provider', 'region', 'cluster', 'namespace']"
      :filtered-count="filteredTableData.length"
      :total-count="tableData.length"
      @apply="refreshData"
      @reset="resetFilters"
    />

    <!-- Trends — AFTER the filter -->
    <TfoSectionCard
      :title="t('monitoring.kubernetes.shared.trends')"
      icon="chart-line"
      v-model:collapsed="trendsCollapsed"
    >
      <TfoChartPanel
        widget-id="K8S10012"
        signal="metrics"
        icon="chart-line"
        :title="t('monitoring.kubernetes.shared.endpointReadiness')"
        :subtitle="t('monitoring.kubernetes.shared.endpointReadinessSub')"
        :description="t('monitoring.kubernetes.shared.endpointReadinessSub')"
        :option="readinessTrendOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </TfoSectionCard>

    <!-- Endpoint List Section -->
    <!-- Endpoint List — standard TfoDataTable toolbar -->
    <TfoDataTable
      :title="t('monitoring.kubernetes.endpoints.listTitle')"
      icon="connect"
      :columns="endpointColumns"
      :data="filteredTableData"
      :loading="loading"
      :scroll-x="1110"
      searchable
      :search-placeholder="t('monitoring.kubernetes.endpoints.searchPlaceholder')"
      exportable
      export-filename="kubernetes-endpoints"
      show-count
      :count-label="t('common.items')"
    />

    <!-- Endpoint Detail Drawer -->
    <EndpointsDetailDrawer
      v-model:show="showDrawer"
      :endpoint="selectedEndpoint"
    />
  </div>
</template>
