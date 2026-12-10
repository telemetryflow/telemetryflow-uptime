<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, watch, h } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import type { EChartsOption } from "echarts";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { NTag } from "naive-ui";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import K8sFilterSection from "./shared/K8sFilterSection.vue";
import { ServiceDescribeDrawer } from "@/components/kubernetes";
import { ServiceDetailDrawer } from "./services-components";
import { useAppStore, useKubernetesStore } from "@/store";
import { kubernetesApi } from "@/api/kubernetes";
import { usePagination } from "@/composables/usePagination";
import { formatAge } from "@/utils/format";
import config from "@/config";

// ── Describe Drawer State ─────────────────────────────────────────────────
const showDescribeDrawer = ref(false);
const selectedService = ref<any>(null);

function handleViewDetails(row: ServiceTableData) {
  // Find the full service object from liveServices
  const full = liveServices.value.find(
    (s: any) => s.name === row.name && (s.namespace === row.namespace || s.namespaceName === row.namespace),
  );
  selectedService.value = { ...row, ...(full || {}) };
  showDescribeDrawer.value = true;
}

// ── Detail Drawer State (Agent-Monitoring style) ──────────────────────────
const showDetailDrawer = ref(false);
const selectedDetailService = ref<Record<string, unknown> | null>(null);

function handleView(row: ServiceTableData) {
  const full = liveServices.value.find(
    (s: any) => s.name === row.name && (s.namespace === row.namespace || s.namespaceName === row.namespace),
  );
  selectedDetailService.value = { ...row, ...(full || {}) };
  showDetailDrawer.value = true;
}

// Re-resolve an open drawer's selected service from the freshly-loaded list by
// its stable identity (name + namespace), merging in place so the drawer never
// loses its selection (and snaps shut) on an auto-refresh.
function reresolveSelection(sel: { value: any }): void {
  const cur = sel.value;
  if (!cur) return;
  const full = liveServices.value.find(
    (s: any) =>
      s.name === cur.name &&
      (s.namespace === cur.namespace || s.namespaceName === cur.namespace),
  );
  if (full) sel.value = { ...cur, ...full };
}

// ── Types ────────────────────────────────────────────────────────────────────

interface ServiceTableData {
  key: string;
  name: string;
  namespace: string;
  type: string;
  clusterIP: string;
  externalIP: string;
  ports: string;
  age: string;
  status: string;
}

// ── Store & State ────────────────────────────────────────────────────────────

const appStore = useAppStore();
const k8sStore = useKubernetesStore();
const loading = ref(false);
const searchQuery = ref("");
const { t } = useI18n();

// Real data
const liveServices = ref<any[]>([]);

// Pagination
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

async function loadServices() {
  const clusterId = k8sStore.selectedClusterId;
  if (!clusterId && !config.useMock) return;
  loading.value = true;
  try {
    const result = await kubernetesApi.fetchServices(clusterId || "");
    liveServices.value = Array.isArray(result) ? result : [];
    // Keep an OPEN detail/describe drawer alive across refresh: re-resolve the
    // selected service from the fresh list by its stable identity (name +
    // namespace) and merge it in place instead of nulling the selection, so the
    // drawer stays open until the user closes it.
    reresolveSelection(selectedService);
    reresolveSelection(selectedDetailService);
  } catch (e) {
    console.error("[Services] Failed to load:", e);
    liveServices.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  await k8sStore.loadClusters();
  if (!k8sStore.hasData) await k8sStore.fetchOverview();
  await loadServices();
});

watch(
  () => k8sStore.selectedClusterId,
  () => {
    resetPagination();
    loadServices();
  },
);

// Refetch when the global time range changes
watch(() => appStore.globalTimeRange, () => {
  if (!config.useMock) loadServices();
}, { deep: true });

// Auto-refresh timer driven by the global refresh interval
let refreshTimer: ReturnType<typeof setInterval> | null = null;
function startRefreshTimer() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (appStore.refreshInterval > 0) {
    refreshTimer = setInterval(() => {
      // Pause auto-refresh while a detail/describe drawer is open so it never
      // snaps shut under the user.
      if (showDetailDrawer.value || showDescribeDrawer.value) return;
      loadServices();
    }, appStore.refreshInterval);
  }
}
onMounted(() => startRefreshTimer());
onUnmounted(() => { if (refreshTimer) clearInterval(refreshTimer); });
watch(() => appStore.refreshInterval, () => startRefreshTimer());

// ── Stat panels ──────────────────────────────────────────────────────────────

const tableData = computed<ServiceTableData[]>(() => {
  return liveServices.value.map((s: any, i: number) => ({
    key: String(i + 1),
    name: s.name ?? "",
    namespace: s.namespace ?? s.namespaceName ?? "",
    type: s.type ?? "ClusterIP",
    clusterIP: s.clusterIP ?? s.cluster_ip ?? "-",
    externalIP: s.externalIP ?? s.external_ip ?? "-",
    ports: s.ports ?? formatPorts(s.portList ?? s.port_list ?? []),
    age: s.age ?? formatAge(s.createdAt ?? s.created_at ?? ""),
    status: s.status ?? "Active",
  }));
});

function formatPorts(ports: any[]): string {
  if (!Array.isArray(ports) || ports.length === 0) return "-";
  return ports
    .map((p: any) => {
      const name = p.name ? `${p.name}:` : "";
      return `${p.port ?? ""}${name}${p.protocol ?? "TCP"}`;
    })
    .join(", ");
}

const filteredTableData = computed(() => {
  let data = tableData.value;
  const ns = selectedNamespace.value;
  if (ns) {
    data = data.filter((s) => s.namespace === ns);
  }
  if (searchQuery.value) {
    const q = searchQuery.value.toLowerCase();
    data = data.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.namespace.toLowerCase().includes(q) ||
        s.type.toLowerCase().includes(q) ||
        s.clusterIP.toLowerCase().includes(q),
    );
  }
  return data;
});

const stats = computed(() => {
  const data = filteredTableData.value;
  const types: Record<string, number> = {};
  data.forEach((s) => {
    types[s.type] = (types[s.type] ?? 0) + 1;
  });
  const headless = data.filter((s) => s.clusterIP === "None").length;
  const externalName = types["ExternalName"] ?? 0;
  const withExternalIP = data.filter(
    (s) => s.externalIP && s.externalIP !== "-" && s.externalIP !== "",
  ).length;
  const namespaces = new Set(data.map((s) => s.namespace)).size;
  return {
    total: data.length,
    clusterIP: types["ClusterIP"] ?? 0,
    nodePort: types["NodePort"] ?? 0,
    loadBalancer: types["LoadBalancer"] ?? 0,
    headless,
    externalName,
    withExternalIP,
    namespaces,
  };
});

const statPanels = computed(() => [
  {
    title: t('monitoring.kubernetes.services.statTotal'),
    value: stats.value.total,
    icon: "carbon:network-3",
    color: "primary" as const,
  },
  {
    title: t('monitoring.kubernetes.services.statClusterIP'),
    value: stats.value.clusterIP,
    icon: "carbon:network-overlay",
    color: "info" as const,
  },
  {
    title: t('monitoring.kubernetes.services.statNodePort'),
    value: stats.value.nodePort,
    icon: "carbon:port-output",
    color: "success" as const,
  },
  {
    title: t('monitoring.kubernetes.services.statLoadBalancer'),
    value: stats.value.loadBalancer,
    icon: "carbon:load-balancer-global",
    color: "warning" as const,
  },
  {
    title: t('monitoring.kubernetes.services.statHeadless'),
    value: stats.value.headless,
    icon: "carbon:connect",
    color: "info" as const,
  },
  {
    title: t('monitoring.kubernetes.services.statExternalName'),
    value: stats.value.externalName,
    icon: "carbon:categories",
    color: "info" as const,
  },
  {
    title: t('monitoring.kubernetes.services.statWithExternalIp'),
    value: stats.value.withExternalIP,
    icon: "carbon:ibm-cloud-internet-services",
    color: "success" as const,
  },
  {
    title: t('monitoring.kubernetes.services.statNamespaces'),
    value: stats.value.namespaces,
    icon: "carbon:box",
    color: "primary" as const,
  },
]);

// ── Trends (flat trend over the global time range) ────────────────────────────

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

function trendOption(
  series: Array<{ name: string; value: number; color: string }>,
): EChartsOption {
  // Do NOT set `legend` or `grid` here — TfoChart injects the standard TFO
  // bottom stack (grid.bottom:58 → xAxis → dataZoom slider bottom:34 h:18 →
  // legend bottom:6) via its mergedOption. Overriding either key here would
  // re-stack the slider/legend and break the "zoom-slider + legend below the
  // x-axis" layout (see TfoChart.vue buildStdAxisTooltip / mergedOption).
  return {
    tooltip: { trigger: "axis" },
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
}

const serviceCountTrendOption = computed<EChartsOption>(() =>
  trendOption([
    { name: t("monitoring.kubernetes.services.statTotal"), value: stats.value.total, color: "#6366f1" },
    { name: t("monitoring.kubernetes.services.statClusterIP"), value: stats.value.clusterIP, color: "#06b6d4" },
    { name: t("monitoring.kubernetes.services.statNodePort"), value: stats.value.nodePort, color: "#22c55e" },
    { name: t("monitoring.kubernetes.services.statLoadBalancer"), value: stats.value.loadBalancer, color: "#f59e0b" },
  ]),
);
const networkTrendOption = computed<EChartsOption>(() =>
  trendOption([
    { name: t("monitoring.kubernetes.shared.networkTraffic"), value: 0, color: "#8b5cf6" },
  ]),
);

// ── Table columns ────────────────────────────────────────────────────────────

const serviceColumns = computed(() => [
  {
    title: t('monitoring.kubernetes.shared.colName'),
    subtitle: t('monitoring.kubernetes.services.colNameSub'),
    key: "name",
    sorter: "default" as const,
    defaultSortOrder: "ascend",
    minWidth: 220,
    render: (row: ServiceTableData) => h("span", { class: "cell-name cell-wrap" }, row.name),
  },
  {
    title: t('monitoring.kubernetes.shared.colNamespace'),
    subtitle: t('monitoring.kubernetes.shared.colNamespaceSub'),
    key: "namespace",
    sorter: "default" as const,
    width: 180,
    render: (row: ServiceTableData) =>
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
    title: t('monitoring.kubernetes.services.colType'),
    subtitle: t('monitoring.kubernetes.services.colTypeSub'),
    key: "type",
    sorter: "default" as const,
    width: 130,
    align: "center",
  },
  {
    title: t('monitoring.kubernetes.services.colClusterIP'),
    subtitle: t('monitoring.kubernetes.services.colClusterIPSub'),
    key: "clusterIP",
    width: 160,
    align: "center",
  },
  {
    title: t('monitoring.kubernetes.services.colExternalIP'),
    subtitle: t('monitoring.kubernetes.services.colExternalIPSub'),
    key: "externalIP",
    width: 160,
    align: "center",
  },
  {
    title: t('monitoring.kubernetes.services.colPorts'),
    subtitle: t('monitoring.kubernetes.services.colPortsSub'),
    key: "ports",
    width: 280,
    render: (row: ServiceTableData) => h("span", { class: "cell-wrap" }, row.ports),
  },
  {
    title: t('monitoring.kubernetes.shared.colAge'),
    subtitle: t('monitoring.kubernetes.shared.colAgeSub'),
    key: "age",
    width: 110,
    align: "right",
  },
  {
    title: t('monitoring.kubernetes.shared.colStatus'),
    subtitle: t('monitoring.kubernetes.services.colStatusSub'),
    key: "status",
    width: 130,
    align: "center",
    render: (row: ServiceTableData) =>
      h(
        NTag,
        {
          type: row.status === "Active" ? "success" : "warning",
          size: "small",
          bordered: false,
        },
        () => row.status,
      ),
  },
  {
    title: t('monitoring.kubernetes.shared.actions'),
    key: "actions",
    width: 100,
    align: "center" as const,
    fixed: "right" as const,
    render: (row: ServiceTableData) =>
      h(TfoTableActions, {
        actions: [{ key: "view", icon: "magnify", label: t('monitoring.kubernetes.shared.viewDetails') }],
        onAction: () => handleView(row),
      }),
  },
]);

// ── Actions ──────────────────────────────────────────────────────────────────

function refreshData() {
  loadServices();
}

</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.services.title')"
      :subtitle="t('monitoring.kubernetes.services.subtitle')"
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
         namespace driven by the kubernetes store) -->
    <K8sFilterSection
      :fields="['provider', 'region', 'cluster', 'namespace']"
      :filtered-count="filteredTableData.length"
      :total-count="tableData.length"
      @apply="refreshData"
      @reset="resetFilters"
    />

    <!-- Trends -->
    <TfoSectionCard
      :title="t('monitoring.kubernetes.shared.trends')"
      icon="chart-line"
      v-model:collapsed="trendsCollapsed"
    >
      <div class="grid grid--2">
        <TfoChartPanel
          widget-id="K8S10135"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.services.trendCount')"
          :subtitle="t('monitoring.kubernetes.services.trendCountSubtitle')"
          :description="t('monitoring.kubernetes.services.trendCount')"
          :option="serviceCountTrendOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10136"
          signal="metrics"
          icon="chart-line"
          unit="B/s"
          :title="t('monitoring.kubernetes.shared.networkTraffic')"
          :subtitle="t('monitoring.kubernetes.shared.networkTrafficSubtitle')"
          :description="t('monitoring.kubernetes.shared.networkTraffic')"
          :option="networkTrendOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
    </TfoSectionCard>

    <!-- Service List — standard TfoDataTable toolbar -->
    <TfoDataTable
      :title="t('monitoring.kubernetes.services.listTitle')"
      icon="network-3"
      :columns="(serviceColumns as any)"
      :data="filteredTableData"
      :loading="loading"
      :scroll-x="1470"
      searchable
      :search-placeholder="t('monitoring.kubernetes.services.searchPlaceholder')"
      exportable
      export-filename="kubernetes-services"
      show-count
      :count-label="t('common.items')"
    />

    <!-- Service Describe Drawer -->
    <ServiceDescribeDrawer
      v-model:show="showDescribeDrawer"
      :service="selectedService"
      :cluster-id="k8sStore.selectedClusterId || ''"
    />

    <!-- Service Detail Drawer -->
    <ServiceDetailDrawer
      v-model:show="showDetailDrawer"
      :service="selectedDetailService"
    />
  </div>
</template>
