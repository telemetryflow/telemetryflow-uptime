// useCacheDetail — engine-agnostic instance-detail state: instance metadata,
// KPIs, command/throughput/memory charts, keyspace + slowlog tables, events, raw JSON.
import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import type { MockCacheInstance } from "@/mocks/cache-monitoring-data";
import { MOCK_REDIS_SLOWLOG, type MockRedisSlowlogEntry } from "@/mocks/cache-monitoring-data";
import type { KeyValueItem } from "@/platform/components/data/TfoKeyValueGrid.vue";
import type { TimelineEvent } from "@/platform";
import { useAppStore } from "@/store";
import type { CacheEngineConfig, MetricSeries } from "./cacheEngine";
import { statusVariant } from "./cacheEngine";
import {
  toPoints,
  latestOf,
  timeseriesOption,
  formatBytes,
  formatCompact,
  type Point,
} from "./cacheCharts";

export interface CacheStatItem {
  label: string;
  value: string | number;
  icon: string;
  accent: "primary" | "success" | "warning" | "error" | "info" | "default";
  valueColor?: string;
}

export interface CacheDetailOptions {
  /**
   * Explicit instance id (drawer usage). When omitted the composable falls
   * back to the `id` route param so the detail page + deep links keep working.
   */
  instanceId?: () => string | undefined;
}

export function useCacheDetail(engine: CacheEngineConfig, options: CacheDetailOptions = {}) {
  const { t } = useI18n();
  const route = useRoute();
  const router = useRouter();
  const appStore = useAppStore();

  const instanceId = computed(
    () => options.instanceId?.() ?? (route.params.id as string | undefined) ?? "",
  );
  const loading = ref(true);
  const instance = ref<MockCacheInstance | null>(null);
  const metrics = ref<Record<string, MetricSeries[]>>({});

  const mk = engine.metricKeys;
  const points = (key: string): Point[] => toPoints(metrics.value[key]);

  async function load() {
    if (!instanceId.value) return;
    loading.value = true;
    try {
      const [inst, m] = await Promise.all([
        engine.api.getInstance(instanceId.value),
        engine.api.getMetrics(instanceId.value),
      ]);
      instance.value = inst;
      metrics.value = m;
    } finally {
      loading.value = false;
    }
  }

  const memory = computed(() => points(mk.memory));
  const hitRate = computed(() => points(mk.hitRate));
  const throughput = computed(() => points(mk.throughput));
  const clients = computed(() => points(mk.clients));
  const evictions = computed(() => points(mk.evictions));

  // Window maximum of a point series (0 when empty) — used for the peak KPIs.
  const peakOf = (pts: Point[]): number => pts.reduce((mx, p) => Math.max(mx, p[1]), 0);

  const kpis = computed<CacheStatItem[]>(() => [
    { label: t("monitoring.cache.metrics.memoryUsage"), value: formatBytes(latestOf(memory.value)), icon: "carbon:memory", accent: "primary" },
    { label: t("monitoring.cache.metrics.hitRate"), value: `${latestOf(hitRate.value).toFixed(2)}%`, icon: "carbon:target", accent: "success", valueColor: "#16a34a" },
    { label: t("monitoring.cache.metrics.connectedClients"), value: formatCompact(latestOf(clients.value)), icon: "carbon:user-multiple", accent: "info" },
    { label: t("monitoring.cache.metrics.throughput"), value: `${formatCompact(latestOf(throughput.value))} ops/s`, icon: "carbon:flash", accent: "default" },
  ]);

  // Drawer stat strip (Right Panel standard): same real-data derivations as the
  // page KPIs, as exactly 8 cards so the #stats shell renders a clean 4×2 grid
  // (per TFO rule: >4 stats → 8, never 5/6/7). Cards 7–8 are window maxima of
  // the real throughput/memory series.
  const panelStats = computed<CacheStatItem[]>(() => [
    { label: t("monitoring.cache.metrics.hitRate"), value: `${latestOf(hitRate.value).toFixed(2)}%`, icon: "carbon:target", accent: "success", valueColor: "#16a34a" },
    { label: t("monitoring.cache.metrics.missRate"), value: `${Math.max(0, 100 - latestOf(hitRate.value)).toFixed(2)}%`, icon: "carbon:close-outline", accent: "error", valueColor: "#f97316" },
    { label: t("monitoring.cache.metrics.memoryUsage"), value: formatBytes(latestOf(memory.value)), icon: "carbon:memory", accent: "primary", valueColor: "#8b5cf6" },
    { label: t("monitoring.cache.metrics.throughput"), value: `${formatCompact(latestOf(throughput.value))} ops/s`, icon: "carbon:flash", accent: "default", valueColor: "#16a34a" },
    { label: t("monitoring.cache.metrics.connectedClients"), value: formatCompact(latestOf(clients.value)), icon: "carbon:user-multiple", accent: "info", valueColor: "#3b82f6" },
    { label: t("monitoring.cache.metrics.evictions"), value: formatCompact(latestOf(evictions.value)), icon: "carbon:trash-can", accent: "warning", valueColor: latestOf(evictions.value) > 0 ? "#f97316" : "#16a34a" },
    { label: t("monitoring.cache.metrics.peakThroughput"), value: `${formatCompact(peakOf(throughput.value))} ops/s`, icon: "carbon:meter", accent: "info", valueColor: "#0d9488" },
    { label: t("monitoring.cache.metrics.peakMemory"), value: formatBytes(peakOf(memory.value)), icon: "carbon:chart-maximum", accent: "primary", valueColor: "#8b5cf6" },
  ]);

  const metadata = computed<KeyValueItem[]>(() => {
    const i = instance.value;
    return [
      { label: t("monitoring.cache.table.host"), value: `${i?.host ?? "—"}:${i?.port ?? ""}`, icon: "carbon:server-dns", mono: true },
      { label: t("monitoring.cache.table.version"), value: i?.version ?? "—", icon: "carbon:version" },
      { label: t("monitoring.cache.table.mode"), value: i?.mode ?? "—", icon: "carbon:branch" },
      { label: t("monitoring.cache.table.maxMemory"), value: i?.maxmemory ?? "—", icon: "carbon:data-volume" },
      { label: t("monitoring.cache.detail.evictionPolicy"), value: i?.evictionPolicy ?? "—", icon: "carbon:policy" },
      { label: t("monitoring.cache.table.status"), value: i?.status ?? t("monitoring.cache.status.unknown"), icon: "carbon:pulse", badge: statusColor(i?.status) },
    ];
  });

  const commandOption = computed(() => {
    const keys = engine.commandKeys ?? [];
    return timeseriesOption(
      keys.map((c, idx) => ({
        name: c.label,
        data: points(c.key),
        color: idx === 0 ? "#16a34a" : "#f97316",
      })),
      "ops",
    );
  });

  const throughputOption = computed(() =>
    timeseriesOption([{ name: t("monitoring.cache.metrics.throughput"), data: throughput.value, area: true, color: "#3b82f6" }], "ops/s"),
  );
  const memoryOption = computed(() =>
    timeseriesOption([{ name: t("monitoring.cache.metrics.memory"), data: memory.value, area: true, color: "#8b5cf6" }], "B"),
  );
  const hitRateOption = computed(() =>
    timeseriesOption([{ name: t("monitoring.cache.metrics.hitRate"), data: hitRate.value, area: true, color: "#16a34a" }], "%"),
  );
  const evictionsOption = computed(() =>
    timeseriesOption([{ name: t("monitoring.cache.metrics.evictions"), data: evictions.value, color: "#f97316" }], "keys"),
  );

  interface KeyspaceRow {
    metric: string;
    current: string;
    peak: string;
  }
  const keyspaceRows = computed<KeyspaceRow[]>(() => {
    const rows: { key: string; label: string; unit?: "bytes" | "num" }[] = [
      { key: mk.throughput, label: t("monitoring.cache.detail.keyspace.throughput"), unit: "num" },
      { key: mk.clients, label: t("monitoring.cache.detail.keyspace.clients"), unit: "num" },
      { key: mk.memory, label: t("monitoring.cache.detail.keyspace.memory"), unit: "bytes" },
      { key: mk.evictions, label: t("monitoring.cache.metrics.evictions"), unit: "num" },
    ];
    return rows.map((r) => {
      const pts = points(r.key);
      const cur = latestOf(pts);
      const peak = pts.reduce((mx, p) => Math.max(mx, p[1]), 0);
      const fmt = r.unit === "bytes" ? formatBytes : formatCompact;
      return { metric: r.label, current: fmt(cur), peak: fmt(peak) };
    });
  });

  const slowlog = computed<MockRedisSlowlogEntry[]>(() =>
    engine.key === "redis" ? MOCK_REDIS_SLOWLOG : [],
  );

  const events = computed<TimelineEvent[]>(() => {
    const i = instance.value;
    if (!i) return [];
    const list: TimelineEvent[] = [
      { timestamp: i.lastSeenAt, type: "info", message: t("monitoring.cache.detail.events.heartbeat"), source: "health-check" },
    ];
    if (i.status === "degraded") {
      list.unshift({ timestamp: i.lastSeenAt, type: "warning", message: t("monitoring.cache.detail.events.degraded"), source: "monitor" });
    }
    if (i.status === "unreachable") {
      list.unshift({ timestamp: i.lastSeenAt, type: "error", message: t("monitoring.cache.detail.events.unreachable"), source: "monitor" });
    }
    if (latestOf(evictions.value) > 0) {
      list.push({ timestamp: i.lastSeenAt, type: "warning", message: t("monitoring.cache.detail.events.evicted"), source: "eviction", count: Math.round(latestOf(evictions.value)) });
    }
    return list;
  });

  const statusVar = computed(() => statusVariant(instance.value?.status ?? "unknown"));

  function goBack() {
    router.push(engine.overviewPath);
  }

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => {
        load().catch(() => undefined);
      }, appStore.refreshInterval);
    }
  }

  onMounted(() => {
    load();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.globalTimeRange, () => load().catch(() => undefined));
  watch(() => appStore.refreshInterval, startTimer);
  watch(instanceId, () => load().catch(() => undefined));

  return {
    engine,
    instanceId,
    loading,
    instance,
    kpis,
    panelStats,
    metadata,
    commandOption,
    throughputOption,
    memoryOption,
    hitRateOption,
    evictionsOption,
    keyspaceRows,
    slowlog,
    events,
    statusVar,
    goBack,
    reload: load,
  };
}

function statusColor(status?: string): string {
  if (status === "healthy") return "#16a34a";
  if (status === "degraded") return "#f59e0b";
  if (status === "unreachable") return "#ef4444";
  return "#94a3b8";
}
