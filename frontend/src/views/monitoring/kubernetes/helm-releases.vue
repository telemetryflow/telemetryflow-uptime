<script setup lang="ts">
// Helm Releases — Helm release tracking.
// Static mock-data page (no backend dependency); demonstrates the TFO
// component standard: stat-panel-first, TfoSectionCard chart groups,
// TfoDataTable with TfoTableHeaderCell + timeCell.
import { computed, h, onMounted, onUnmounted, ref, watch } from "vue";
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
  timeCell,
} from "@/platform";
import { config } from "@/config";
import { useKubernetesStore } from "@/store";
import { getHelmReleases } from "@/api/kubernetes-state";
import K8sFilterSection from "./shared/K8sFilterSection.vue";
import { HelmReleaseDetailDrawer } from "./helm-releases-components";
import type { HelmReleaseRow } from "./helm-releases-components";

const { t } = useI18n();
const k8sStore = useKubernetesStore();

// ── Mock data ───────────────────────────────────────────────────────────────

// The active cluster is owned by the shared kubernetes store; releases are
// fetched from the real backend (Helm collector-populated table).
const { selectedClusterId } = storeToRefs(k8sStore);
const releaseData = ref<HelmReleaseRow[]>([]);
const loading = ref(false);

async function loadReleases(): Promise<void> {
  if (!selectedClusterId.value) return;
  loading.value = true;
  try {
    const items = await getHelmReleases(selectedClusterId.value);
    releaseData.value = items.map((r) => ({
      id: r.id,
      name: r.name,
      namespace: r.namespace,
      chart: r.chart,
      version: r.version,
      appVersion: r.appVersion,
      status: r.status as HelmReleaseRow["status"],
      updated: r.updated,
      notes: r.notes,
    }));
  } finally {
    loading.value = false;
  }
}

watch(selectedClusterId, () => void loadReleases());
onMounted(async () => {
  if (!selectedClusterId.value) await k8sStore.loadClusters();
  else void loadReleases();
});
onUnmounted(() => {});

// ── Release-history chart helpers ─────────────────────────────────────────────
// Real Helm status strings vary (deployed, superseded, failed, pending-install,
// pending-upgrade, uninstalling, uninstalled, unknown). Fold them into the three
// buckets this page models so the timeline is never silently empty.
type HistStatus = "deployed" | "failed" | "pending";
const HIST_STATUSES: HistStatus[] = ["deployed", "failed", "pending"];
const HIST_COLORS: Record<HistStatus, string> = {
  deployed: "#22c55e",
  failed: "#ef4444",
  pending: "#f59e0b",
};

function normalizeStatus(raw: string): HistStatus {
  const s = String(raw).toLowerCase();
  if (s.includes("fail")) return "failed";
  if (s.includes("pending") || s.includes("uninstall")) return "pending";
  return "deployed";
}

// Backend timestamps may arrive as seconds or milliseconds — coerce to ms.
function toMs(ts: number): number {
  return Number.isFinite(ts) && ts > 0 && ts < 1e12 ? ts * 1000 : ts;
}

const releaseHistory = computed<EChartsOption>(() => {
  const points = 48;
  const labels: Record<HistStatus, string> = {
    deployed: t("monitoring.kubernetes.helmReleases.seriesDeployed"),
    failed: t("monitoring.kubernetes.helmReleases.seriesFailed"),
    pending: t("monitoring.kubernetes.helmReleases.seriesPending"),
  };
  const baseOption = (series: unknown[]): EChartsOption => ({
    xAxis: { type: "time" },
    yAxis: { type: "value", minInterval: 1 },
    tooltip: { trigger: "axis" },
    series: series as EChartsOption["series"],
  });

  // Real mode: cumulative count per status across a window derived from each
  // release's last-updated time (a release contributes to its status line from
  // the bucket it was last updated onward). Built ONLY from the real releases the
  // page already loaded — never fabricated.
  if (!config.useMock) {
    const rows = releaseData.value;
    // Empty list → valid, structured flat zero baseline (last 24h) so the chart
    // renders cleanly instead of a bare hole.
    if (rows.length === 0) {
      const now = Date.now();
      const step = (24 * 3600000) / (points - 1);
      const flat = HIST_STATUSES.map((st) => ({
        name: labels[st],
        type: "line" as const,
        smooth: true,
        showSymbol: false,
        areaStyle: { opacity: 0.12 },
        stack: "releases",
        itemStyle: { color: HIST_COLORS[st] },
        data: Array.from({ length: points }, (_, i) => [now - (points - 1 - i) * step, 0]),
      }));
      return baseOption(flat);
    }
    // Window spans the releases' own updated timestamps up to now.
    const times = rows.map((r) => toMs(r.updated)).filter((n) => Number.isFinite(n) && n > 0);
    const now = Date.now();
    let from = times.length ? Math.min(...times) : now - 24 * 3600000;
    let to = Math.max(now, times.length ? Math.max(...times) : now);
    if (to - from < 3600000) {
      from -= 3600000;
      to += 3600000;
    }
    const step = (to - from) / (points - 1);
    const series = HIST_STATUSES.map((st) => ({
      name: labels[st],
      type: "line" as const,
      smooth: true,
      showSymbol: false,
      areaStyle: { opacity: 0.12 },
      stack: "releases",
      itemStyle: { color: HIST_COLORS[st] },
      data: Array.from({ length: points }, (_, i) => {
        const bucket = from + i * step;
        const count = rows.filter(
          (r) => normalizeStatus(r.status) === st && toMs(r.updated) <= bucket,
        ).length;
        return [bucket, count];
      }),
    }));
    return baseOption(series);
  }

  const now = Date.now();
  const step = 3600000;
  const gen = (base: number, amp: number) =>
    Array.from({ length: points }, (_, i) => {
      const v = base + Math.sin(i / 6) * amp + (Math.random() - 0.5) * amp * 0.4;
      return [now - (points - 1 - i) * step, Math.max(0, Math.round(v))];
    });
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value", minInterval: 1 },
    tooltip: { trigger: "axis" },
    series: [
      { name: t("monitoring.kubernetes.helmReleases.seriesDeployed"), type: "line", smooth: true, showSymbol: false, areaStyle: { opacity: 0.12 }, stack: "releases", data: gen(6, 1), itemStyle: { color: "#22c55e" } },
      { name: t("monitoring.kubernetes.helmReleases.seriesFailed"), type: "line", smooth: true, showSymbol: false, areaStyle: { opacity: 0.12 }, stack: "releases", data: gen(1, 1), itemStyle: { color: "#ef4444" } },
      { name: t("monitoring.kubernetes.helmReleases.seriesPending"), type: "line", smooth: true, showSymbol: false, areaStyle: { opacity: 0.12 }, stack: "releases", data: gen(1, 0), itemStyle: { color: "#f59e0b" } },
    ],
  };
});

// ── Filters ─────────────────────────────────────────────────────────────────
// K8sFilterSection drives provider/region/cluster/namespace via the store.
// The page-specific status filter below narrows the mock data further.
const selectedStatus = ref<string | null>(null);

const statusOptions = computed(() => [
  { label: t("monitoring.kubernetes.helmReleases.statusDeployed"), value: "deployed" },
  { label: t("monitoring.kubernetes.helmReleases.statusFailed"), value: "failed" },
  { label: t("monitoring.kubernetes.helmReleases.statusPending"), value: "pending" },
]);

const filteredReleaseData = computed(() =>
  releaseData.value.filter(
    (r) =>
      (!k8sStore.selectedNamespace || r.namespace === k8sStore.selectedNamespace) &&
      (!selectedStatus.value || r.status === selectedStatus.value),
  ),
);

function resetFilters() {
  selectedStatus.value = null;
  k8sStore.resetAllFilters();
}

// ── Columns ─────────────────────────────────────────────────────────────────

function statusTag(status: HelmReleaseRow["status"]) {
  switch (status) {
    case "deployed": return { type: "success" as const, label: t("monitoring.kubernetes.helmReleases.statusDeployed") };
    case "failed": return { type: "error" as const, label: t("monitoring.kubernetes.helmReleases.statusFailed") };
    case "pending": return { type: "warning" as const, label: t("monitoring.kubernetes.helmReleases.statusPending") };
  }
}

const columns = computed<DataTableColumns<HelmReleaseRow>>(() => [
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.helmReleases.colName"), caption: t("monitoring.kubernetes.helmReleases.colNameSub") }),
    key: "name",
    minWidth: 180,
    sorter: "default" as const,
    defaultSortOrder: "ascend" as const,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.shared.colNamespace"), caption: t("monitoring.kubernetes.shared.colNamespaceSub") }),
    key: "namespace",
    width: 150,
    sorter: "default" as const,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.helmReleases.colChart"), caption: t("monitoring.kubernetes.helmReleases.colChartSub") }),
    key: "chart",
    width: 180,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.helmReleases.colVersion"), caption: t("monitoring.kubernetes.helmReleases.colVersionSub") }),
    key: "version",
    width: 120,
    align: "center" as const,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.helmReleases.colAppVersion"), caption: t("monitoring.kubernetes.helmReleases.colAppVersionSub") }),
    key: "appVersion",
    width: 140,
    align: "center" as const,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.shared.colStatus"), caption: t("monitoring.kubernetes.helmReleases.colStatusSub") }),
    key: "status",
    width: 130,
    align: "center" as const,
    render: (row: HelmReleaseRow) => {
      const s = statusTag(row.status);
      return h(NTag, { type: s.type, size: "small", bordered: false }, () => s.label);
    },
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.helmReleases.colUpdated"), caption: t("monitoring.kubernetes.helmReleases.colUpdatedSub") }),
    key: "updated",
    width: 170,
    defaultSortOrder: "descend" as const,
    sorter: (a: HelmReleaseRow, b: HelmReleaseRow) => a.updated - b.updated,
    render: (row: HelmReleaseRow) => timeCell(row.updated),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.helmReleases.colNotes"), caption: t("monitoring.kubernetes.helmReleases.colNotesSub") }),
    key: "notes",
    minWidth: 240,
  },
  {
    title: t("monitoring.kubernetes.shared.actions"),
    key: "actions",
    width: 80,
    align: "center" as const,
    fixed: "right" as const,
    render: (row: HelmReleaseRow) =>
      h(TfoTableActions, {
        actions: [{ key: "view", icon: "magnify", label: t("monitoring.kubernetes.shared.viewDetails") }],
        onAction: () => openDetail(row),
      }),
  },
]);

const pagination = { pageSize: 20, showSizePicker: true, pageSizes: [10, 20, 50] };

// ── Detail drawer ─────────────────────────────────────────────────────────────

const showDrawer = ref(false);
const selectedRelease = ref<HelmReleaseRow | null>(null);

function openDetail(row: HelmReleaseRow) {
  selectedRelease.value = row;
  showDrawer.value = true;
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.helmReleases.title')"
      :subtitle="t('monitoring.kubernetes.helmReleases.subtitle')"
      icon="carbon:package"
    />

    <div class="grid grid--stats">
      <TfoStatCard :label="t('monitoring.kubernetes.helmReleases.statTotal')" :value="filteredReleaseData.length" icon="carbon:package" accent="primary" />
      <TfoStatCard :label="t('monitoring.kubernetes.helmReleases.statDeployed')" :value="filteredReleaseData.filter((r) => r.status === 'deployed').length" icon="carbon:checkmark-outline" accent="success" />
      <TfoStatCard :label="t('monitoring.kubernetes.helmReleases.statFailed')" :value="filteredReleaseData.filter((r) => r.status === 'failed').length" icon="carbon:close-outline" accent="error" />
      <TfoStatCard :label="t('monitoring.kubernetes.helmReleases.statPending')" :value="filteredReleaseData.filter((r) => r.status === 'pending').length" icon="carbon:time" accent="warning" />
    </div>

    <!-- Shared multi-tenant filter — provider/region/cluster/namespace -->
    <K8sFilterSection
      :fields="['provider', 'region', 'cluster', 'namespace']"
      :filtered-count="filteredReleaseData.length"
      :total-count="releaseData.length"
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

    <TfoSectionCard
      :title="t('monitoring.kubernetes.helmReleases.chartsSection')"
      icon="carbon:chart-area"
    >
      <TfoChartPanel
        widget-id="K8S10205"
        signal="metrics"
        icon="carbon:package"
        :title="t('monitoring.kubernetes.helmReleases.releaseHistory')"
        :subtitle="t('monitoring.kubernetes.helmReleases.releaseHistorySub')"
        :description="t('monitoring.kubernetes.helmReleases.releaseHistorySub')"
        :option="releaseHistory"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </TfoSectionCard>

    <TfoDataTable
      :title="t('monitoring.kubernetes.helmReleases.tableTitle')"
      icon="carbon:package"
      :columns="columns"
      :data="filteredReleaseData"
      :scroll-x="1270"
      :pagination="pagination"
      :row-key="(row: HelmReleaseRow) => row.id"
      searchable
      :search-keys="['name', 'namespace', 'chart']"
      show-count
      :count-label="t('common.items')"
      exportable
      export-filename="k8s-helm-releases"
    />

    <HelmReleaseDetailDrawer
      v-model:show="showDrawer"
      :release="selectedRelease"
    />
  </div>
</template>
