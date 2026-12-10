<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, watch, h } from "vue";
import { useI18n } from "vue-i18n";
import { TfoBadge, TfoChartPanel, TfoSectionCard } from "@/platform";
import type { EChartsOption } from "echarts";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { NTag } from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import K8sFilterSection from "./shared/K8sFilterSection.vue";
import { IngressDetailDrawer } from "./ingress-components";
import { useAppStore, useKubernetesStore } from "@/store";
import { kubernetesApi } from "@/api/kubernetes";
import { usePagination } from "@/composables/usePagination";
import { formatAge } from "@/utils/format";
import config from "@/config";

// ── Types ────────────────────────────────────────────────────────────────────

type IngressSource = "ingress" | "gateway";

interface IngressTableData {
  key: string;
  name: string;
  namespace: string;
  loadBalancers: string;
  rules: string;
  age: string;
  source: IngressSource;
}

// ── Store & State ────────────────────────────────────────────────────────────

const k8sStore = useKubernetesStore();
const appStore = useAppStore();
const loading = ref(false);
const searchQuery = ref("");
const { t } = useI18n();
const liveIngresses = ref<any[]>([]);
const liveHttpRoutes = ref<any[]>([]);

const { resetPagination } = usePagination();

// ── Detail drawer ─────────────────────────────────────────────────────────────

const showDrawer = ref(false);
const selectedRow = ref<IngressTableData | null>(null);

function handleView(row: IngressTableData) {
  selectedRow.value = row;
  showDrawer.value = true;
}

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

async function loadIngresses() {
  const clusterId = k8sStore.selectedClusterId;
  if (!clusterId && !config.useMock) return;
  loading.value = true;
  try {
    const [ingresses, httpRoutes] = await Promise.all([
      kubernetesApi.fetchIngresses(clusterId || ""),
      kubernetesApi.fetchHttpRoutes(clusterId || ""),
    ]);
    liveIngresses.value = Array.isArray(ingresses) ? ingresses : [];
    liveHttpRoutes.value = Array.isArray(httpRoutes) ? httpRoutes : [];
    // Keep an OPEN detail drawer alive across refresh: re-resolve the selected
    // row from the fresh list by its stable identity (name + namespace + source)
    // instead of nulling it, so the drawer stays open until the user closes it.
    if (selectedRow.value) {
      const cur = selectedRow.value;
      const fresh = tableData.value.find(
        (i) =>
          i.name === cur.name &&
          i.namespace === cur.namespace &&
          i.source === cur.source,
      );
      if (fresh) selectedRow.value = fresh;
    }
  } catch (e) {
    console.error("[Ingress] Failed to load:", e);
    liveIngresses.value = [];
    liveHttpRoutes.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  await k8sStore.loadClusters();
  if (!k8sStore.hasData) await k8sStore.fetchOverview();
  await loadIngresses();
});

watch(
  () => k8sStore.selectedClusterId,
  () => {
    resetPagination();
    loadIngresses();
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
      loadIngresses();
    }, appStore.refreshInterval);
}
onMounted(startTimer);
onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer);
});
watch(() => appStore.globalTimeRange, () => loadIngresses());
watch(() => appStore.refreshInterval, startTimer);

// ── Table data ───────────────────────────────────────────────────────────────

const tableData = computed<IngressTableData[]>(() => {
  const ingressRows: IngressTableData[] = liveIngresses.value.map(
    (ing: any, i: number) => ({
      key: `ing-${i + 1}`,
      name: ing.name ?? "",
      namespace: ing.namespace ?? ing.namespaceName ?? "",
      loadBalancers: formatLBs(
        ing.loadBalancers ?? ing.loadBalancerIngress ?? [],
      ),
      rules: formatRules(ing.rules ?? ing.ruleList ?? []),
      age: formatAge(ing.createdAt ?? ing.created_at ?? ing.age ?? ""),
      source: "ingress",
    }),
  );

  const gatewayRows: IngressTableData[] = liveHttpRoutes.value.map(
    (hr: any, i: number) => ({
      key: `hr-${hr.id ?? i + 1}`,
      name: hr.name ?? "",
      namespace: hr.namespace ?? "",
      loadBalancers: formatParentRefs(hr.parentRefs ?? []),
      rules: formatHttpRouteRules(hr),
      age: formatAge(hr.createdAt ?? hr.created_at ?? hr.age ?? ""),
      source: "gateway",
    }),
  );

  return [...ingressRows, ...gatewayRows];
});

function formatParentRefs(refs: any[]): string {
  if (!Array.isArray(refs) || refs.length === 0) return "-";
  return refs
    .map((r: any) => (r.sectionName ? `${r.name}/${r.sectionName}` : r.name))
    .filter(Boolean)
    .join(", ");
}

function formatHttpRouteRules(hr: any): string {
  const hostnames: string[] = Array.isArray(hr.hostnames) ? hr.hostnames : [];
  const hostPart = hostnames.length > 0 ? hostnames.join(", ") : "*";
  const rules: any[] = Array.isArray(hr.rules) ? hr.rules : [];
  if (rules.length === 0) return hostPart;
  const detail = rules
    .map((rule: any) => {
      const path = rule.matches?.[0]?.pathValue ?? "/";
      const backends = (rule.backendRefs ?? [])
        .map((b: any) => `${b.name}${b.port ? ":" + b.port : ""}`)
        .join(", ");
      return `${hostPart}${path} → ${backends}`;
    })
    .join(", ");
  return detail;
}

function formatLBs(lbs: any): string {
  if (typeof lbs === "string") return lbs || "-";
  if (!Array.isArray(lbs) || lbs.length === 0) return "-";
  // Handle both string[] (backend) and {ip,hostname}[] formats
  const formatted = lbs.map((lb: any) =>
    typeof lb === "string" ? lb : (lb.ip ?? lb.hostname ?? ""),
  ).filter(Boolean);
  if (formatted.length === 0) return "-";
  return formatted.join(", ");
}

function formatRules(rules: any): string {
  if (typeof rules === "string") return rules || "-";
  if (!Array.isArray(rules) || rules.length === 0) return "-";
  return rules
    .map((r: any) => {
      const host = r.host ?? "*";
      // Handle nested paths array (backend IngressRuleProps format)
      if (Array.isArray(r.paths) && r.paths.length > 0) {
        return r.paths
          .map((p: any) => {
            const path = p.path ?? "/";
            const svc = p.serviceName ?? p.backend ?? "";
            const port = p.servicePort ?? p.port ?? "";
            return `${host}${path} \u2192 ${svc}${port ? ":" + port : ""}`;
          })
          .join(", ");
      }
      // Flat format (mock data)
      const path = r.path ?? "/";
      const backend = r.backend ?? r.serviceName ?? "";
      const port = r.port ?? r.servicePort ?? "";
      return `${host}${path} \u2192 ${backend}${port ? ":" + port : ""}`;
    })
    .join(", ");
}

const filteredTableData = computed(() => {
  let data = tableData.value;
  const ns = selectedNamespace.value;
  if (ns) {
    data = data.filter((i) => i.namespace === ns);
  }
  if (searchQuery.value) {
    const q = searchQuery.value.toLowerCase();
    data = data.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.namespace.toLowerCase().includes(q) ||
        i.rules.toLowerCase().includes(q) ||
        i.loadBalancers.toLowerCase().includes(q) ||
        i.source.toLowerCase().includes(q),
    );
  }
  return data;
});

const stats = computed(() => {
  const data = filteredTableData.value;
  const namespaces = new Set(data.map((i) => i.namespace));
  const withLB = data.filter(
    (i) => i.loadBalancers !== "-" && i.loadBalancers !== "",
  ).length;
  return {
    total: data.length,
    namespaces: namespaces.size,
    withLB,
    withoutLB: data.length - withLB,
  };
});

const statPanels = computed(() => [
  {
    title: t('monitoring.kubernetes.ingress.statTotal'),
    value: stats.value.total,
    icon: "carbon:traffic-flow",
    color: "primary" as const,
  },
  {
    title: t('monitoring.kubernetes.ingress.statNamespaces'),
    value: stats.value.namespaces,
    icon: "carbon:box",
    color: "info" as const,
  },
  {
    title: t('monitoring.kubernetes.ingress.statWithLB'),
    value: stats.value.withLB,
    icon: "carbon:load-balancer-global",
    color: "success" as const,
  },
  {
    title: t('monitoring.kubernetes.ingress.statWithoutLb'),
    value: stats.value.withoutLB,
    icon: "carbon:warning",
    color: "warning" as const,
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
}

const ingressCountTrendOption = computed<EChartsOption>(() =>
  trendOption([
    { name: t("monitoring.kubernetes.ingress.statTotal"), value: stats.value.total, color: "#6366f1" },
    { name: t("monitoring.kubernetes.ingress.statWithLB"), value: stats.value.withLB, color: "#22c55e" },
    { name: t("monitoring.kubernetes.ingress.statWithoutLb"), value: stats.value.withoutLB, color: "#f59e0b" },
  ]),
);
const networkTrendOption = computed<EChartsOption>(() =>
  trendOption([
    { name: t("monitoring.kubernetes.shared.networkTraffic"), value: 0, color: "#8b5cf6" },
  ]),
);

// ── Table columns ────────────────────────────────────────────────────────────

const ingressColumns = computed<DataTableColumns<IngressTableData>>(() => [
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
    title: t('monitoring.kubernetes.ingress.colSource'),
    subtitle: t('monitoring.kubernetes.ingress.colSourceSub'),
    key: "source",
    width: 150,
    render: (row) =>
      h(
        TfoBadge,
        { variant: row.source === "gateway" ? "info" : "success" },
        () =>
          row.source === "gateway"
            ? t('monitoring.kubernetes.ingress.sourceGateway')
            : t('monitoring.kubernetes.ingress.sourceIngress'),
      ),
  },
  {
    title: t('monitoring.kubernetes.ingress.colLB'),
    subtitle: t('monitoring.kubernetes.ingress.colLBSub'),
    key: "loadBalancers",
    width: 300,
    render: (row) => h("span", { class: "cell-wrap" }, row.loadBalancers),
  },
  {
    title: t('monitoring.kubernetes.ingress.colRules'),
    subtitle: t('monitoring.kubernetes.ingress.colRulesSub'),
    key: "rules",
    width: 500,
    render: (row) => h("span", { class: "cell-wrap" }, row.rules),
  },
  { title: t('monitoring.kubernetes.shared.colAge'), subtitle: t('monitoring.kubernetes.shared.colAgeSub'), key: "age", width: 110, align: "right" },
  {
    title: t('monitoring.kubernetes.shared.actions'),
    key: "action",
    align: "center" as const,
    fixed: "right" as const,
    width: 100,
    render(row) {
      return h(TfoTableActions, {
        actions: [{ key: "view", icon: "magnify", label: t('monitoring.kubernetes.shared.viewDetails') }],
        onAction: (key: string) => {
          if (key === "view") handleView(row);
        },
      });
    },
  },
]);

function refreshData() {
  loadIngresses();
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.ingress.title')"
      :subtitle="t('monitoring.kubernetes.ingress.subtitle')"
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
      <div class="grid grid--2">
        <TfoChartPanel
          widget-id="K8S10010"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.ingress.trendCount')"
          :subtitle="t('monitoring.kubernetes.ingress.trendCountSub')"
          :description="t('monitoring.kubernetes.ingress.trendCountSub')"
          :option="ingressCountTrendOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10011"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.shared.networkTraffic')"
          :subtitle="t('monitoring.kubernetes.shared.networkTrafficSub')"
          :description="t('monitoring.kubernetes.shared.networkTrafficSub')"
          :option="networkTrendOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
    </TfoSectionCard>

    <!-- Ingress List Section -->
    <!-- Ingress List — standard TfoDataTable toolbar -->
    <TfoDataTable
      :title="t('monitoring.kubernetes.ingress.listTitle')"
      icon="traffic-flow"
      :columns="ingressColumns"
      :data="filteredTableData"
      :loading="loading"
      :scroll-x="1560"
      searchable
      :search-placeholder="t('monitoring.kubernetes.ingress.searchPlaceholder')"
      exportable
      export-filename="kubernetes-ingress"
      show-count
      :count-label="t('common.items')"
    />

    <!-- Ingress Detail Drawer -->
    <IngressDetailDrawer
      v-model:show="showDrawer"
      :ingress="selectedRow"
    />
  </div>
</template>
