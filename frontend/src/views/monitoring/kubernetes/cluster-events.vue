<script setup lang="ts">
// Cluster Events — Kubernetes event stream monitoring.
// Wired to REAL data: pulls the merged kubernetes_events + logs stream via
// useResourceEvents().fetchK8sEvents(clusterId) and derives both the event
// table (ClusterEventRow[]) and the per-minute Event Rate chart from it.
// A static mock branch is retained for config.useMock demos.
import { computed, h, onMounted, ref, watch } from "vue";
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
import {
  useResourceEvents,
  type ResourceEvent,
} from "@/composables/useResourceEvents";
import K8sFilterSection from "./shared/K8sFilterSection.vue";
import { ClusterEventDetailDrawer } from "./cluster-events-components";
import type { ClusterEventRow } from "./cluster-events-components";

const { t } = useI18n();
const k8sStore = useKubernetesStore();

// Reasons that promote a Warning event to the "error" severity bucket.
const ERROR_REASONS = new Set([
  "Failed",
  "FailedScheduling",
  "FailedMount",
  "FailedCreatePodSandBox",
  "BackOff",
  "CrashLoopBackOff",
  "Unhealthy",
  "OOMKilling",
  "OOMKilled",
  "NodeNotReady",
  "Evicted",
]);

function classifySeverity(e: ResourceEvent): ClusterEventRow["type"] {
  if (e.type === "Warning") {
    return ERROR_REASONS.has(e.reason) ? "error" : "warning";
  }
  return "normal";
}

// ── Real event data ───────────────────────────────────────────────────────────

const { events: rawEvents, loading, fetchK8sEvents } = useResourceEvents();

// Static mock rows (only used when config.useMock is true).
const mockEventData = ref<ClusterEventRow[]>(
  config.useMock ? [
    { id: "1", lastSeen: Date.now() - 45000, type: "warning", reason: "FailedScheduling", object: "pod/api-gateway-7d9", namespace: "production", message: "0/6 nodes are available: 6 Insufficient cpu.", count: 12 },
    { id: "2", lastSeen: Date.now() - 120000, type: "error", reason: "BackOff", object: "pod/worker-6f8c-x4rk2", namespace: "production", message: "Back-off restarting failed container", count: 8 },
    { id: "3", lastSeen: Date.now() - 300000, type: "normal", reason: "Pulled", object: "pod/web-frontend-55b", namespace: "staging", message: "Successfully pulled image \"nginx:1.25.3\"", count: 1 },
    { id: "4", lastSeen: Date.now() - 480000, type: "normal", reason: "Created", object: "pod/web-frontend-55b", namespace: "staging", message: "Created container nginx", count: 1 },
    { id: "5", lastSeen: Date.now() - 600000, type: "normal", reason: "Started", object: "pod/web-frontend-55b", namespace: "staging", message: "Started container nginx", count: 1 },
    { id: "6", lastSeen: Date.now() - 900000, type: "warning", reason: "Killing", object: "pod/grpc-server-c9d", namespace: "production", message: "Stopping container grpc-server", count: 3 },
    { id: "7", lastSeen: Date.now() - 1800000, type: "error", reason: "Unhealthy", object: "pod/redis-cache-2e1", namespace: "cache", message: "Readiness probe failed: HTTP probe failed with statuscode: 503", count: 5 },
    { id: "8", lastSeen: Date.now() - 3600000, type: "normal", reason: "SuccessfulCreate", object: "replicaset/celery-worker-f4a", namespace: "production", message: "Created pod: celery-worker-f4a-7h2k", count: 2 },
  ] : [],
);

// Real events → ClusterEventRow[]; mock branch passes through the static array.
const eventData = computed<ClusterEventRow[]>(() => {
  if (config.useMock) return mockEventData.value;
  return rawEvents.value.map((e, idx) => ({
    id: `${e.source || "evt"}-${e.lastSeen}-${idx}`,
    lastSeen: e.lastSeen,
    type: classifySeverity(e),
    reason: e.reason,
    object: e.source || "-",
    namespace: k8sStore.selectedNamespace || "-",
    message: e.message,
    count: e.count,
  }));
});

// Load clusters (populates selectedClusterId) then fetch this cluster's events.
async function loadEvents() {
  if (config.useMock) return;
  if (!k8sStore.selectedClusterId) await k8sStore.loadClusters();
  const clusterId = k8sStore.selectedClusterId;
  if (!clusterId) return;
  await fetchK8sEvents(clusterId, {
    namespace: k8sStore.selectedNamespace || undefined,
  });
}

onMounted(loadEvents);
watch(
  () => [k8sStore.selectedClusterId, k8sStore.selectedNamespace],
  () => {
    if (!config.useMock) loadEvents();
  },
);

// ── Event Rate chart (per-minute buckets, zero baseline) ──────────────────────

const SEVERITY_COLORS: Record<ClusterEventRow["type"], string> = {
  warning: "#f59e0b",
  error: "#ef4444",
  normal: "#22c55e",
};

function bucketSeries(
  rows: ClusterEventRow[],
  severity: ClusterEventRow["type"],
  buckets: number[],
  step: number,
): [number, number][] {
  const counts = new Map<number, number>();
  for (const r of rows) {
    if (r.type !== severity) continue;
    const bucket = Math.floor(r.lastSeen / step) * step;
    counts.set(bucket, (counts.get(bucket) || 0) + 1);
  }
  // Zero baseline: every bucket present even when no event landed in it.
  return buckets.map((b) => [b, counts.get(b) || 0]);
}

const eventRate = computed<EChartsOption>(() => {
  const step = 60000; // 1 minute
  const points = 60; // last hour
  const now = Math.floor(Date.now() / step) * step;
  const buckets = Array.from(
    { length: points },
    (_, i) => now - (points - 1 - i) * step,
  );

  if (config.useMock) {
    const gen = (base: number, amp: number): [number, number][] =>
      buckets.map((b, i) => {
        const v = base + Math.sin(i / 5) * amp + (Math.random() - 0.5) * amp * 0.5;
        return [b, Math.max(0, Math.round(v))];
      });
    return {
      xAxis: { type: "time" },
      yAxis: { type: "value", minInterval: 1 },
      tooltip: { trigger: "axis" },
      series: [
        { name: t("monitoring.kubernetes.clusterEvents.seriesWarning"), type: "line", smooth: true, showSymbol: false, connectNulls: true, data: gen(6, 3), itemStyle: { color: SEVERITY_COLORS.warning } },
        { name: t("monitoring.kubernetes.clusterEvents.seriesError"), type: "line", smooth: true, showSymbol: false, connectNulls: true, data: gen(2, 1), itemStyle: { color: SEVERITY_COLORS.error } },
        { name: t("monitoring.kubernetes.clusterEvents.seriesNormal"), type: "line", smooth: true, showSymbol: false, connectNulls: true, data: gen(15, 4), itemStyle: { color: SEVERITY_COLORS.normal } },
      ],
    };
  }

  const rows = filteredEventData.value;
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value", minInterval: 1 },
    tooltip: { trigger: "axis" },
    series: [
      { name: t("monitoring.kubernetes.clusterEvents.seriesWarning"), type: "line", smooth: true, showSymbol: false, connectNulls: true, data: bucketSeries(rows, "warning", buckets, step), itemStyle: { color: SEVERITY_COLORS.warning } },
      { name: t("monitoring.kubernetes.clusterEvents.seriesError"), type: "line", smooth: true, showSymbol: false, connectNulls: true, data: bucketSeries(rows, "error", buckets, step), itemStyle: { color: SEVERITY_COLORS.error } },
      { name: t("monitoring.kubernetes.clusterEvents.seriesNormal"), type: "line", smooth: true, showSymbol: false, connectNulls: true, data: bucketSeries(rows, "normal", buckets, step), itemStyle: { color: SEVERITY_COLORS.normal } },
    ],
  };
});

// ── Filters ─────────────────────────────────────────────────────────────────
// K8sFilterSection drives provider/region/cluster/namespace via the store.
// The page-specific type filter below narrows the data further.
const selectedType = ref<string | null>(null);

const typeOptions = computed(() => [
  { label: t("monitoring.kubernetes.clusterEvents.typeWarning"), value: "warning" },
  { label: t("monitoring.kubernetes.clusterEvents.typeError"), value: "error" },
  { label: t("monitoring.kubernetes.clusterEvents.typeNormal"), value: "normal" },
]);

const filteredEventData = computed(() =>
  eventData.value.filter(
    (e) =>
      (!k8sStore.selectedNamespace || e.namespace === k8sStore.selectedNamespace) &&
      (!selectedType.value || e.type === selectedType.value),
  ),
);

function resetFilters() {
  selectedType.value = null;
  k8sStore.resetAllFilters();
}

// ── Columns ─────────────────────────────────────────────────────────────────

function typeTag(type: ClusterEventRow["type"]) {
  switch (type) {
    case "warning": return { type: "warning" as const, label: t("monitoring.kubernetes.clusterEvents.typeWarning") };
    case "error": return { type: "error" as const, label: t("monitoring.kubernetes.clusterEvents.typeError") };
    case "normal": return { type: "success" as const, label: t("monitoring.kubernetes.clusterEvents.typeNormal") };
  }
}

const columns = computed<DataTableColumns<ClusterEventRow>>(() => [
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.clusterEvents.colLastSeen"), caption: t("monitoring.kubernetes.clusterEvents.colLastSeenSub") }),
    key: "lastSeen",
    width: 170,
    defaultSortOrder: "descend" as const,
    sorter: (a: ClusterEventRow, b: ClusterEventRow) => a.lastSeen - b.lastSeen,
    render: (row: ClusterEventRow) => timeCell(row.lastSeen),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.clusterEvents.colType"), caption: t("monitoring.kubernetes.clusterEvents.colTypeSub") }),
    key: "type",
    width: 120,
    align: "center" as const,
    render: (row: ClusterEventRow) => {
      const s = typeTag(row.type);
      return h(NTag, { type: s.type, size: "small", bordered: false }, () => s.label);
    },
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.clusterEvents.colReason"), caption: t("monitoring.kubernetes.clusterEvents.colReasonSub") }),
    key: "reason",
    width: 180,
    sorter: "default" as const,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.clusterEvents.colObject"), caption: t("monitoring.kubernetes.clusterEvents.colObjectSub") }),
    key: "object",
    minWidth: 200,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.clusterEvents.colMessage"), caption: t("monitoring.kubernetes.clusterEvents.colMessageSub") }),
    key: "message",
    minWidth: 380,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.clusterEvents.colCount"), caption: t("monitoring.kubernetes.clusterEvents.colCountSub") }),
    key: "count",
    width: 100,
    align: "center" as const,
    sorter: (a: ClusterEventRow, b: ClusterEventRow) => a.count - b.count,
  },
  {
    title: t("monitoring.kubernetes.shared.actions"),
    key: "actions",
    width: 80,
    align: "center" as const,
    fixed: "right" as const,
    render: (row: ClusterEventRow) =>
      h(TfoTableActions, {
        actions: [{ key: "view", icon: "magnify", label: t("monitoring.kubernetes.shared.viewDetails") }],
        onAction: () => openDetail(row),
      }),
  },
]);

const pagination = { pageSize: 20, showSizePicker: true, pageSizes: [10, 20, 50] };

// ── Detail drawer ─────────────────────────────────────────────────────────────

const showDrawer = ref(false);
const selectedEvent = ref<ClusterEventRow | null>(null);

function openDetail(row: ClusterEventRow) {
  selectedEvent.value = row;
  showDrawer.value = true;
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.clusterEvents.title')"
      :subtitle="t('monitoring.kubernetes.clusterEvents.subtitle')"
      icon="carbon:events"
    />

    <div class="grid grid--stats">
      <TfoStatCard :label="t('monitoring.kubernetes.clusterEvents.statTotal')" :value="filteredEventData.length" icon="carbon:events" accent="primary" />
      <TfoStatCard :label="t('monitoring.kubernetes.clusterEvents.statWarning')" :value="filteredEventData.filter((e) => e.type === 'warning').length" icon="carbon:warning-alt" accent="warning" />
      <TfoStatCard :label="t('monitoring.kubernetes.clusterEvents.statError')" :value="filteredEventData.filter((e) => e.type === 'error').length" icon="carbon:close-outline" accent="error" />
      <TfoStatCard :label="t('monitoring.kubernetes.clusterEvents.statNormal')" :value="filteredEventData.filter((e) => e.type === 'normal').length" icon="carbon:checkmark-outline" accent="success" />
    </div>

    <!-- Shared multi-tenant filter — provider/region/cluster/namespace -->
    <K8sFilterSection
      :fields="['provider', 'region', 'cluster', 'namespace']"
      :filtered-count="filteredEventData.length"
      :total-count="eventData.length"
      @apply="() => {}"
      @reset="resetFilters"
    >
      <template #extra>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="filter" />
            {{ t('monitoring.kubernetes.clusterEvents.colType') }}
          </label>
          <TfoSelect
            v-model:value="selectedType"
            :options="typeOptions"
            :placeholder="t('monitoring.kubernetes.clusterEvents.colType')"
            size="small"
            class="filter-select"
            clearable
            filterable
          />
        </div>
      </template>
    </K8sFilterSection>

    <TfoSectionCard
      :title="t('monitoring.kubernetes.clusterEvents.chartsSection')"
      icon="carbon:chart-line"
    >
      <TfoChartPanel
        widget-id="K8S10123"
        signal="events"
        icon="chart-line"
        unit="count"
        :title="t('monitoring.kubernetes.clusterEvents.eventRate')"
        :subtitle="t('monitoring.kubernetes.clusterEvents.eventRateSub')"
        :description="t('monitoring.kubernetes.clusterEvents.eventRateDesc')"
        :option="eventRate"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </TfoSectionCard>

    <TfoDataTable
      :title="t('monitoring.kubernetes.clusterEvents.tableTitle')"
      icon="carbon:events"
      :columns="columns"
      :data="filteredEventData"
      :scroll-x="1100"
      :pagination="pagination"
      :row-key="(row: ClusterEventRow) => row.id"
      searchable
      :search-keys="['reason', 'object', 'message']"
      show-count
      :count-label="t('common.items')"
      exportable
      export-filename="k8s-cluster-events"
    />

    <ClusterEventDetailDrawer
      v-model:show="showDrawer"
      :event="selectedEvent"
    />
  </div>
</template>
