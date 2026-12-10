<script setup lang="ts">
/**
 * SIN Service Detail Panel.
 *
 * Right-side detail panel for a discovered service, built on the shared
 * TfoDetailPanel shell. It SELF-FETCHES the service's real per-pod resources +
 * USE trends (serviceIntelligenceApi.getServiceResources) whenever the panel
 * opens or the selected service / global time range changes, so the parent only
 * needs to pass the `service` node.
 *
 * Body order mirrors the service-map Service Details panel 1:1 (using ONLY
 * SIN's real data):
 *   #stats. Small stat cards (#stats slot) — pods / CPU / memory / restarts + RED.
 *   1. Status banner.
 *   2. Service Information (TfoKeyValueColor) — identity.
 *   3. Performance (TfoKeyValueColor) — RED summary from service.metrics.
 *   4. Resource Usage Trends (SinTrendCharts, 2×2) — CPU / Memory / Disk / Network.
 *   5. Pod Resources (TfoKeyValueColor) — real per-pod aggregates (omitted when none).
 *   6. Events — real resource events (honest empty state).
 *   7. Raw JSON — global TfoRawJsonSection of the real service + resources object.
 *
 * HONESTY: values come from real data only; when the platform has no k8s pod
 * data the stats read 0 / "—", the trend charts render empty, and the events
 * block shows the standard empty state — nothing is fabricated.
 */
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useLayoutStore } from "@/platform/stores/layout";
import { useAppStore } from "@/store";
import {
  TfoDetailPanel,
  TfoStatCard,
  TfoKeyValueColor,
  TfoSectionLabel,
  TfoEmptyState,
  TfoButton,
  TfoIcon,
} from "@/platform";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { ColorKeyValueRow } from "@/platform";
import { useResourceEvents } from "@/composables/useResourceEvents";
import ResourceEventsSection from "@/components/monitoring/ResourceEventsSection.vue";
import { humanizeMetric } from "@/utils/format";
import {
  serviceIntelligenceApi,
  type ServiceNode,
  type ServiceResourceStat,
  type ServiceResourceTrends,
  type ServiceResourceRow,
} from "@/api/service-intelligence";
import SinTrendCharts, {
  type SinTrendChartConfig,
} from "./panels/SinTrendCharts.vue";

const props = defineProps<{
  show: boolean;
  service: ServiceNode | null;
}>();

const emit = defineEmits<{ "update:show": [value: boolean] }>();

const { t } = useI18n();
const appStore = useAppStore();

const layoutStore = useLayoutStore();
watch(
  () => props.show,
  (v) => layoutStore.toggleDetailPanel(v),
  { immediate: true },
);
watch(
  () => layoutStore.detailPanelOpen,
  (v) => {
    if (!v) emit("update:show", false);
  },
);

// ── Self-fetch resources + USE trends ────────────────────────────────────────
const EMPTY_TRENDS: ServiceResourceTrends = {
  cpu: [],
  memory: [],
  disk: [],
  network: [],
};
const EMPTY_STAT: ServiceResourceStat = {
  podsReady: 0,
  podsTotal: 0,
  cpuUsedMilli: null,
  memUsedMi: null,
  restarts: 0,
};

const loading = ref(false);
const stat = ref<ServiceResourceStat>({ ...EMPTY_STAT });
const trends = ref<ServiceResourceTrends>({ ...EMPTY_TRENDS });
const resourceRows = ref<ServiceResourceRow[]>([]);

async function fetchResources(service: ServiceNode) {
  loading.value = true;
  try {
    const from = new Date(appStore.globalTimeRange.start).toISOString();
    const to = new Date(appStore.globalTimeRange.end).toISOString();
    const result = await serviceIntelligenceApi.getServiceResources(service.id, {
      name: service.name,
      namespace: service.namespace,
      from,
      to,
    });
    stat.value = result?.stat ?? { ...EMPTY_STAT };
    trends.value = result?.trends ?? { ...EMPTY_TRENDS };
    resourceRows.value = result?.resources ?? [];
  } catch {
    stat.value = { ...EMPTY_STAT };
    trends.value = { ...EMPTY_TRENDS };
    resourceRows.value = [];
  } finally {
    loading.value = false;
  }
}

watch(
  [
    () => props.show,
    () => props.service?.id,
    () => appStore.globalTimeRange.start,
    () => appStore.globalTimeRange.end,
  ],
  ([visible]) => {
    if (visible && props.service) {
      fetchResources(props.service);
      fetchGenericEvents(props.service.name, props.service.name);
    } else if (!visible) {
      stat.value = { ...EMPTY_STAT };
      trends.value = { ...EMPTY_TRENDS };
      resourceRows.value = [];
    }
  },
  { immediate: true },
);

// ── Stat cards (real values) ─────────────────────────────────────────────────
const DASH = "—";
const podsValue = computed(
  () => `${stat.value.podsReady}/${stat.value.podsTotal}`,
);
const cpuValue = computed(() =>
  stat.value.cpuUsedMilli === null ? DASH : `${stat.value.cpuUsedMilli}m`,
);
const memValue = computed(() =>
  stat.value.memUsedMi === null ? DASH : `${stat.value.memUsedMi} Mi`,
);

// ── Section palette (mirrors service-map ServiceDetailPerformance) ───────────
const OK = "#22c55e";
const WARN = "#f59e0b";
const ERR = "#ef4444";
const INFO = "#0ea5e9";

// ── Service Information (identity) — mirrors ServiceDetailInfo ────────────────
const infoRows = computed<ColorKeyValueRow[]>(() => {
  const s = props.service;
  if (!s) return [];
  return [
    { key: t("monitoring.serviceIntelligence.detail.name"), value: s.displayName || s.name, icon: "carbon:intent-request-active", iconColor: "#3b82f6", mono: true },
    { key: t("monitoring.serviceIntelligence.typeLabel"), value: s.type, icon: "carbon:category", iconColor: "#8b5cf6", mono: true },
    { key: t("monitoring.serviceIntelligence.statusLabel"), value: s.status, icon: "carbon:status-change", iconColor: "#10b981" },
    { key: t("monitoring.serviceIntelligence.namespaceLabel"), value: s.namespace, icon: "carbon:namespace", iconColor: "#0ea5e9", mono: true },
    { key: t("monitoring.serviceIntelligence.environmentLabel"), value: s.environment, icon: "carbon:deployment-pattern", iconColor: "#f59e0b", mono: true },
  ];
});

// ── Performance (RED summary) — mirrors ServiceDetailPerformance ──────────────
// Honest "—" when metrics / a value is absent; real numbers (incl. 0) otherwise.
const perfRows = computed<ColorKeyValueRow[]>(() => {
  const m = props.service?.metrics;
  const fmt = (v: number | null | undefined, suffix: string) =>
    v == null ? DASH : `${v}${suffix}`;
  // Latencies go through the GLOBAL humanizer so a raw long (350919.3) reads as
  // "5.8 m" / "8.3 s" instead of overflowing the value column.
  const ms = (v: number | null | undefined) => (v == null ? DASH : humanizeMetric(v, "ms"));
  const err = m?.errorRate;
  const p99 = m?.p99Latency;
  return [
    { key: t("monitoring.serviceIntelligence.detail.perf.requestRate"), value: fmt(m?.requestRate, " req/min"), icon: "carbon:meter", iconColor: INFO, mono: true },
    { key: t("monitoring.serviceIntelligence.detail.perf.errorRate"), value: fmt(err, "%"), icon: "carbon:error-outline", iconColor: (err ?? 0) > 1 ? ERR : OK, valueColor: (err ?? 0) > 1 ? ERR : OK },
    { key: t("monitoring.serviceIntelligence.detail.perf.p50"), value: ms(m?.p50Latency), icon: "carbon:chart-line", iconColor: INFO, mono: true },
    { key: t("monitoring.serviceIntelligence.detail.perf.p99"), value: ms(p99), icon: "carbon:data-vis-4", iconColor: (p99 ?? 0) > 500 ? ERR : OK, valueColor: (p99 ?? 0) > 500 ? ERR : OK },
    { key: t("monitoring.serviceIntelligence.detail.perf.avgLatency"), value: ms(m?.avgLatency), icon: "carbon:time", iconColor: INFO, mono: true },
  ];
});

// ── Pod Resources (insights) — real per-pod aggregates only (honest "—") ──────
// Mirrors ServiceDetailInsights' per-item breakdown treatment. SIN exposes no
// percentage-based CPU/Mem/Disk utilization or capacity, so absolute per-pod
// usage is shown; the section is omitted entirely when no pod rows exist
// (never fabricated).
const podRows = computed<ColorKeyValueRow[]>(() =>
  resourceRows.value.map((r) => ({
    key: r.name,
    value: t("monitoring.serviceIntelligence.detail.pods.rowValue", {
      cpu: r.cpu.usageMilli == null ? DASH : `${r.cpu.usageMilli}m`,
      mem: r.memory.usageMi == null ? DASH : `${r.memory.usageMi} Mi`,
      restarts: r.restarts,
    }),
    icon: "carbon:container-services",
    iconColor: r.restarts > 0 ? WARN : OK,
    mono: true,
  })),
);

// ── Trend charts (CPU / Memory / Disk / Network) — real USE series ───────────
const trendCharts = computed<SinTrendChartConfig[]>(() => [
  {
    widgetId: "SIN10040",
    icon: "carbon:chip",
    unit: "mCore",
    title: t("monitoring.serviceIntelligence.detail.trend.cpu.title"),
    subtitle: t("monitoring.serviceIntelligence.detail.trend.cpu.subtitle"),
    description: t("monitoring.serviceIntelligence.detail.trend.cpu.description"),
    seriesName: t("monitoring.serviceIntelligence.detail.trend.cpu.title"),
    data: trends.value.cpu,
    color: "#3b82f6",
  },
  {
    widgetId: "SIN10041",
    icon: "ph:memory-fill",
    unit: "Mi",
    title: t("monitoring.serviceIntelligence.detail.trend.memory.title"),
    subtitle: t("monitoring.serviceIntelligence.detail.trend.memory.subtitle"),
    description: t("monitoring.serviceIntelligence.detail.trend.memory.description"),
    seriesName: t("monitoring.serviceIntelligence.detail.trend.memory.title"),
    data: trends.value.memory,
    color: "#8b5cf6",
  },
  {
    widgetId: "SIN10042",
    icon: "carbon:data-volume",
    unit: "Mi",
    title: t("monitoring.serviceIntelligence.detail.trend.disk.title"),
    subtitle: t("monitoring.serviceIntelligence.detail.trend.disk.subtitle"),
    description: t("monitoring.serviceIntelligence.detail.trend.disk.description"),
    seriesName: t("monitoring.serviceIntelligence.detail.trend.disk.title"),
    data: trends.value.disk,
    color: "#14b8a6",
  },
  {
    widgetId: "SIN10043",
    icon: "carbon:network-3",
    unit: "B/s",
    title: t("monitoring.serviceIntelligence.detail.trend.network.title"),
    subtitle: t("monitoring.serviceIntelligence.detail.trend.network.subtitle"),
    description: t("monitoring.serviceIntelligence.detail.trend.network.description"),
    seriesName: t("monitoring.serviceIntelligence.detail.trend.network.title"),
    data: trends.value.network,
    color: "#f59e0b",
  },
]);

// ── Events — REAL resource events for the selected service (honest empty) ─────
const { events, fetchGenericEvents, loading: eventsLoading } = useResourceEvents();

// ── Raw JSON — real service + resources object ───────────────────────────────
const rawData = computed<Record<string, unknown>>(() => ({
  service: props.service,
  stat: stat.value,
  resources: resourceRows.value,
  trends: trends.value,
}));

// ── Status banner (semantic colors by real service status) ───────────────────
const STATUS_STYLE: Record<
  string,
  { color: string; bg: string; border: string; icon: string }
> = {
  healthy: { color: "#22c55e", bg: "rgba(34,197,94,0.12)", border: "rgba(34,197,94,0.35)", icon: "carbon:checkmark-filled" },
  up: { color: "#22c55e", bg: "rgba(34,197,94,0.12)", border: "rgba(34,197,94,0.35)", icon: "carbon:checkmark-filled" },
  running: { color: "#22c55e", bg: "rgba(34,197,94,0.12)", border: "rgba(34,197,94,0.35)", icon: "carbon:checkmark-filled" },
  degraded: { color: "#f59e0b", bg: "rgba(245,158,11,0.12)", border: "rgba(245,158,11,0.35)", icon: "carbon:warning-filled" },
  warning: { color: "#f59e0b", bg: "rgba(245,158,11,0.12)", border: "rgba(245,158,11,0.35)", icon: "carbon:warning-filled" },
  down: { color: "#ef4444", bg: "rgba(239,68,68,0.12)", border: "rgba(239,68,68,0.35)", icon: "carbon:error-filled" },
  unhealthy: { color: "#ef4444", bg: "rgba(239,68,68,0.12)", border: "rgba(239,68,68,0.35)", icon: "carbon:error-filled" },
  critical: { color: "#ef4444", bg: "rgba(239,68,68,0.12)", border: "rgba(239,68,68,0.35)", icon: "carbon:error-filled" },
  unknown: { color: "#94a3b8", bg: "rgba(148,163,184,0.12)", border: "rgba(148,163,184,0.35)", icon: "carbon:unknown" },
};
const statusBanner = computed(
  () => STATUS_STYLE[(props.service?.status || "").toLowerCase()] || STATUS_STYLE.unknown,
);

function close() {
  layoutStore.toggleDetailPanel(false);
}
</script>

<template>
  <TfoDetailPanel
    :title="service?.displayName || service?.name || t('monitoring.serviceIntelligence.detail.title')"
    :subtitle="service ? `${service.type} · ${service.namespace}` : undefined"
    icon="carbon:intent-request-active"
    :loading="loading"
  >
    <template v-if="service" #stats>
      <div class="grid--stats">
        <!-- Row 1 — resources -->
        <TfoStatCard
          size="small"
          icon="carbon:container-services"
          accent="primary"
          value-color="#3b82f6"
          :label="t('monitoring.serviceIntelligence.detail.stat.pods')"
          :value="podsValue"
        />
        <TfoStatCard
          size="small"
          icon="carbon:chip"
          accent="info"
          value-color="#06b6d4"
          :label="t('monitoring.serviceIntelligence.detail.stat.cpu')"
          :value="cpuValue"
        />
        <TfoStatCard
          size="small"
          icon="ph:memory-fill"
          accent="primary"
          value-color="#8b5cf6"
          :label="t('monitoring.serviceIntelligence.detail.stat.memory')"
          :value="memValue"
        />
        <TfoStatCard
          size="small"
          icon="carbon:restart"
          :accent="stat.restarts > 0 ? 'warning' : 'success'"
          :value-color="stat.restarts > 0 ? '#f59e0b' : '#22c55e'"
          :label="t('monitoring.serviceIntelligence.detail.stat.restarts')"
          :value="stat.restarts"
        />
        <!-- Row 2 — status + RED -->
        <TfoStatCard
          size="small"
          icon="carbon:status-change"
          :value-color="statusBanner.color"
          :label="t('monitoring.serviceIntelligence.statusLabel')"
          :value="service.status.toUpperCase()"
        />
        <TfoStatCard
          size="small"
          icon="carbon:chart-line"
          accent="info"
          value-color="#06b6d4"
          :label="t('monitoring.serviceIntelligence.column.reqMin')"
          :value="service.metrics?.requestRate != null ? `${service.metrics.requestRate}` : '—'"
        />
        <TfoStatCard
          size="small"
          icon="carbon:error-filled"
          :accent="(service.metrics?.errorRate ?? 0) > 5 ? 'error' : 'success'"
          :value-color="(service.metrics?.errorRate ?? 0) > 5 ? '#ef4444' : '#22c55e'"
          :label="t('monitoring.serviceIntelligence.column.errorPct')"
          :value="service.metrics ? `${service.metrics.errorRate}%` : '—'"
        />
        <TfoStatCard
          size="small"
          icon="carbon:time"
          accent="warning"
          value-color="#f59e0b"
          :label="t('monitoring.serviceIntelligence.column.p99')"
          :value="service.metrics?.p99Latency != null ? humanizeMetric(service.metrics.p99Latency, 'ms') : '—'"
        />
      </div>
    </template>

    <template v-if="service">
      <!-- 1. Status banner -->
      <div
        class="status-banner"
        :style="{ backgroundColor: statusBanner.bg, color: statusBanner.color, borderColor: statusBanner.border }"
      >
        <TfoIcon :icon="statusBanner.icon" />
        <span><strong>{{ service.status.toUpperCase() }}</strong> — {{ service.displayName || service.name }}</span>
      </div>

      <!-- 2. Service Information (identity) -->
      <div class="detail-section">
        <TfoSectionLabel icon="carbon:information" :label="t('monitoring.serviceIntelligence.detail.info.title')" :count="infoRows.length" />
        <TfoKeyValueColor :rows="infoRows" />
      </div>

      <!-- 3. Performance (RED summary) -->
      <div class="detail-section">
        <TfoSectionLabel icon="carbon:chart-line" :label="t('monitoring.serviceIntelligence.detail.perf.title')" :count="perfRows.length" />
        <TfoKeyValueColor :rows="perfRows" />
      </div>

      <!-- 4. Trend charts (CPU / Memory / Disk / Network) -->
      <SinTrendCharts
        :section-title="t('monitoring.serviceIntelligence.detail.trends.title')"
        section-icon="carbon:chart-line"
        :charts="trendCharts"
        :loading="loading"
      />

      <!-- 5. Pod Resources (insights) — only when real per-pod data exists -->
      <div v-if="podRows.length > 0" class="detail-section">
        <TfoSectionLabel icon="carbon:container-services" :label="t('monitoring.serviceIntelligence.detail.pods.title')" :count="podRows.length" />
        <TfoKeyValueColor :rows="podRows" />
      </div>

      <!-- 6. Events — real resource events for the service -->
      <ResourceEventsSection
        :events="events"
        :loading="eventsLoading"
      />

      <!-- 5. Raw JSON -->
      <TfoRawJsonSection
        :data="rawData"
        :label="t('monitoring.serviceIntelligence.detail.rawJson')"
        :title="t('common.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <TfoEmptyState
      v-else
      icon="carbon:intent-request-active"
      :title="t('monitoring.serviceIntelligence.detail.empty')"
    />

    <template v-if="service" #foot>
      <TfoButton variant="ghost" @click="close">
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>
