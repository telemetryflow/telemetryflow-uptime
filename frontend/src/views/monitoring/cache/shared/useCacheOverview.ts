// useCacheOverview — engine-agnostic overview state: instances, aggregated KPIs,
// hit/miss donut, top-lists, throughput + memory timeseries.
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import type { MockCacheInstance } from "@/mocks/cache-monitoring-data";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import type { HealthSegment } from "@/platform/components/charts/TfoHealthDonut.vue";
import { useAppStore } from "@/store";
import type { CacheEngineConfig } from "./cacheEngine";
import { statusVariant } from "./cacheEngine";
import type { CacheStatItem } from "./useCacheDetail";
import {
  toPoints,
  latestOf,
  sumSeries,
  timeseriesOption,
  formatBytes,
  formatCompact,
  type Point,
} from "./cacheCharts";

interface InstanceMetrics {
  memory: Point[];
  hitRate: Point[];
  throughput: Point[];
  clients: Point[];
  evictions: Point[];
}

const HIT_COLOR = "#16a34a";
const MISS_COLOR = "#f97316";

export function useCacheOverview(engine: CacheEngineConfig) {
  const { t } = useI18n();
  const router = useRouter();
  const appStore = useAppStore();
  const loading = ref(true);
  const instances = ref<MockCacheInstance[]>([]);
  const search = ref("");
  const statusFilter = ref<string[]>([]);
  const metricsById = ref<Record<string, InstanceMetrics>>({});

  const mk = engine.metricKeys;

  async function load() {
    loading.value = true;
    try {
      const list = await engine.api.listInstances();
      instances.value = list;
      const entries = await Promise.all(
        list.map(async (inst) => {
          const m = await engine.api.getMetrics(inst.id);
          const im: InstanceMetrics = {
            memory: toPoints(m[mk.memory]),
            hitRate: toPoints(m[mk.hitRate]),
            throughput: toPoints(m[mk.throughput]),
            clients: toPoints(m[mk.clients]),
            evictions: toPoints(m[mk.evictions]),
          };
          return [inst.id, im] as const;
        }),
      );
      metricsById.value = Object.fromEntries(entries);
    } finally {
      loading.value = false;
    }
  }

  const healthy = computed(() => instances.value.filter((i) => i.status === "healthy").length);
  const degraded = computed(() => instances.value.filter((i) => i.status === "degraded").length);
  const unreachable = computed(() => instances.value.filter((i) => i.status === "unreachable").length);

  const filtered = computed(() =>
    instances.value.filter((i) => {
      const q = search.value.toLowerCase();
      if (q && !i.displayName.toLowerCase().includes(q) && !i.host.toLowerCase().includes(q))
        return false;
      if (statusFilter.value.length && !statusFilter.value.includes(i.status)) return false;
      return true;
    }),
  );
  const statusOptions = computed(() =>
    [...new Set(instances.value.map((i) => i.status))].map((v) => ({
      label: v.charAt(0).toUpperCase() + v.slice(1),
      value: v,
    })),
  );

  function metricsList(): InstanceMetrics[] {
    return instances.value.map((i) => metricsById.value[i.id]).filter(Boolean);
  }

  const totalMemory = computed(() =>
    metricsList().reduce((sum, m) => sum + latestOf(m.memory), 0),
  );
  const totalClients = computed(() =>
    metricsList().reduce((sum, m) => sum + latestOf(m.clients), 0),
  );
  const totalThroughput = computed(() =>
    metricsList().reduce((sum, m) => sum + latestOf(m.throughput), 0),
  );
  const totalEvictions = computed(() =>
    metricsList().reduce((sum, m) => sum + latestOf(m.evictions), 0),
  );
  const avgHitRate = computed(() => {
    const list = metricsList();
    if (!list.length) return 0;
    return list.reduce((sum, m) => sum + latestOf(m.hitRate), 0) / list.length;
  });

  const kpis = computed<CacheStatItem[]>(() => [
    { label: t("monitoring.cache.metrics.hitRate"), value: `${avgHitRate.value.toFixed(2)}%`, icon: "carbon:target", accent: "success", valueColor: HIT_COLOR },
    { label: t("monitoring.cache.metrics.memoryUsed"), value: formatBytes(totalMemory.value), icon: "carbon:memory", accent: "primary" },
    { label: t("monitoring.cache.metrics.connectedClients"), value: formatCompact(totalClients.value), icon: "carbon:user-multiple", accent: "info" },
    { label: t("monitoring.cache.metrics.throughput"), value: `${formatCompact(totalThroughput.value)} ops/s`, icon: "carbon:flash", accent: "default" },
    { label: t("monitoring.cache.metrics.evictions"), value: formatCompact(totalEvictions.value), icon: "carbon:trash-can", accent: "warning", valueColor: totalEvictions.value > 0 ? MISS_COLOR : undefined },
    { label: t("monitoring.cache.metrics.missRate"), value: `${Math.max(0, 100 - avgHitRate.value).toFixed(2)}%`, icon: "carbon:close-outline", accent: "error", valueColor: MISS_COLOR },
    { label: t("monitoring.cache.metrics.avgMemory"), value: formatBytes(instances.value.length ? totalMemory.value / instances.value.length : 0), icon: "carbon:chart-average", accent: "primary" },
    { label: t("monitoring.cache.metrics.instances"), value: instances.value.length, icon: engine.icon, accent: "default" },
  ]);

  const hitMissSegments = computed<HealthSegment[]>(() => {
    const hit = Math.round(avgHitRate.value * 100) / 100;
    const miss = Math.round((100 - hit) * 100) / 100;
    return [
      { label: t("monitoring.cache.overview.hits"), value: hit, color: HIT_COLOR },
      { label: t("monitoring.cache.overview.misses"), value: miss, color: MISS_COLOR },
    ];
  });

  function topList(pick: (m: InstanceMetrics) => number, display: (v: number) => string): TopListItem[] {
    const rows = instances.value
      .map((inst) => {
        const m = metricsById.value[inst.id];
        return { inst, value: m ? pick(m) : 0 };
      })
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
    const max = rows[0]?.value || 1;
    return rows.map((r) => ({
      label: r.inst.displayName,
      sublabel: `${r.inst.host}:${r.inst.port}`,
      value: r.value,
      displayValue: display(r.value),
      percent: (r.value / max) * 100,
    }));
  }

  const topByMemory = computed(() => topList((m) => latestOf(m.memory), formatBytes));
  const topByThroughput = computed(() =>
    topList((m) => latestOf(m.throughput), (v) => `${formatCompact(v)} ops/s`),
  );

  const aggregatedThroughput = computed(() => sumSeries(metricsList().map((m) => m.throughput)));
  const aggregatedMemory = computed(() => sumSeries(metricsList().map((m) => m.memory)));

  const throughputOption = computed(() =>
    timeseriesOption([{ name: t("monitoring.cache.metrics.throughput"), data: aggregatedThroughput.value, area: true, color: "#3b82f6" }], "ops/s"),
  );
  const memoryOption = computed(() =>
    timeseriesOption([{ name: t("monitoring.cache.metrics.memory"), data: aggregatedMemory.value, area: true, color: "#8b5cf6" }], "B"),
  );

  const alertBanner = computed(() => {
    if (unreachable.value > 0) {
      return {
        severity: "critical" as const,
        title: t("monitoring.cache.overview.messages.unreachableTitle", { n: unreachable.value, engine: engine.label }),
        description: t("monitoring.cache.overview.messages.unreachableDescription"),
        count: unreachable.value,
      };
    }
    if (degraded.value > 0) {
      return {
        severity: "warning" as const,
        title: t("monitoring.cache.overview.messages.degradedTitle", { n: degraded.value, engine: engine.label }),
        description: t("monitoring.cache.overview.messages.degradedDescription"),
        count: degraded.value,
      };
    }
    return null;
  });

  function goToDetail(id: string) {
    router.push({ name: engine.detailRouteName, params: { id } });
  }

  let timer: ReturnType<typeof setInterval> | null = null;
  onMounted(() => {
    load();
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => {
        load().catch(() => undefined);
      }, appStore.refreshInterval);
    }
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });

  return {
    engine,
    loading,
    instances,
    healthy,
    degraded,
    unreachable,
    kpis,
    hitMissSegments,
    topByMemory,
    topByThroughput,
    throughputOption,
    memoryOption,
    alertBanner,
    statusVariant,
    search,
    statusFilter,
    filtered,
    statusOptions,
    goToDetail,
    reload: load,
  };
}
