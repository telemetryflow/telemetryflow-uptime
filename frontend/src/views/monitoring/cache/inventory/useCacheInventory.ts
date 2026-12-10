// useCacheInventory — unified cross-engine inventory: list + stats + derived
// per-instance memory/hit-rate mini-series, aggregated KPIs and health banner.
import { ref, computed, onMounted } from "vue";
import type { EChartsOption } from "echarts";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import {
  listCacheInventory,
  getCacheInventoryStats,
  type CacheInventoryInstance,
  type CacheInventoryStats,
} from "@/api/cache-inventory";
import { CACHE_ENGINES, type CacheEngineKey } from "../shared/cacheEngine";
import { toPoints, latestOf, formatBytes, formatCompact, type Point } from "../shared/cacheCharts";

export interface InventoryRow extends CacheInventoryInstance {
  memoryBytes: number;
  memoryPct: number;
  hitRate: number;
  hitRateSeries: number[];
}

const DETAIL_ROUTES: Record<CacheEngineKey, string> = {
  redis: "CacheRedisDetail",
  memcache: "CacheMemcacheDetail",
  valkey: "CacheValkeyDetail",
};

export function parseMaxMemory(raw?: string): number {
  if (!raw) return 0;
  const m = /([\d.]+)\s*([kmgt]?b)/i.exec(raw.trim());
  if (!m) return 0;
  const value = parseFloat(m[1]);
  const unit = m[2].toLowerCase();
  const mult: Record<string, number> = { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3, tb: 1024 ** 4 };
  return value * (mult[unit] ?? 1);
}

export function useCacheInventory() {
  const { t } = useI18n();
  const router = useRouter();
  const loading = ref(true);
  const rows = ref<InventoryRow[]>([]);
  const stats = ref<CacheInventoryStats | null>(null);

  const search = ref("");
  const typeFilter = ref<string[]>([]);
  const statusFilter = ref<string[]>([]);

  async function load() {
    loading.value = true;
    try {
      const [listRes, statsRes] = await Promise.all([
        listCacheInventory({ pageSize: 500 }),
        getCacheInventoryStats(),
      ]);
      stats.value = statsRes;
      const enriched = await Promise.all(
        listRes.instances.map(async (inst): Promise<InventoryRow> => {
          const engine = CACHE_ENGINES[inst.type];
          const maxBytes = parseMaxMemory(inst.metadata?.["maxmemory"] as string | undefined);
          let memoryBytes = 0;
          let hitRate = 0;
          let hitRateSeries: number[] = [];
          try {
            const metrics = await engine.api.getMetrics(inst.id);
            const memPts: Point[] = toPoints(metrics[engine.metricKeys.memory]);
            const hitPts: Point[] = toPoints(metrics[engine.metricKeys.hitRate]);
            memoryBytes = latestOf(memPts);
            hitRate = latestOf(hitPts);
            hitRateSeries = hitPts.map((p) => p[1]);
          } catch {
            // metrics optional — inventory row still renders
          }
          return {
            ...inst,
            memoryBytes,
            memoryPct: maxBytes > 0 ? Math.min(100, (memoryBytes / maxBytes) * 100) : 0,
            hitRate,
            hitRateSeries,
          };
        }),
      );
      rows.value = enriched;
    } finally {
      loading.value = false;
    }
  }

  const filtered = computed(() =>
    rows.value.filter((r) => {
      const q = search.value.toLowerCase();
      if (q && !r.name.toLowerCase().includes(q) && !r.host.toLowerCase().includes(q)) return false;
      if (typeFilter.value.length && !typeFilter.value.includes(r.type)) return false;
      if (statusFilter.value.length && !statusFilter.value.includes(r.status)) return false;
      return true;
    }),
  );

  const totalMemory = computed(() => rows.value.reduce((s, r) => s + r.memoryBytes, 0));
  const connected = computed(() => rows.value.filter((r) => r.status === "healthy").length);
  const unreachableCount = computed(() => rows.value.filter((r) => r.status === "unreachable").length);
  const avgHitRate = computed(() => {
    const withRate = rows.value.filter((r) => r.hitRate > 0);
    if (!withRate.length) return 0;
    return withRate.reduce((s, r) => s + r.hitRate, 0) / withRate.length;
  });

  const kpis = computed(() => [
    { label: t("monitoring.cache.inventory.kpi.totalInstances"), value: stats.value?.total ?? rows.value.length, icon: "carbon:inventory-management", accent: "primary" as const },
    { label: t("monitoring.cache.inventory.kpi.connected"), value: connected.value, icon: "carbon:checkmark-filled", accent: "success" as const, valueColor: "#16a34a" },
    { label: t("monitoring.cache.metrics.memoryUsed"), value: formatBytes(totalMemory.value), icon: "carbon:memory", accent: "info" as const },
    { label: t("monitoring.cache.metrics.hitRate"), value: `${avgHitRate.value.toFixed(2)}%`, icon: "carbon:target", accent: "success" as const, valueColor: "#16a34a" },
    { label: t("monitoring.cache.engines.redis"), value: stats.value?.byType?.redis ?? 0, icon: "simple-icons:redis", accent: "default" as const },
    { label: t("monitoring.cache.engines.valkey"), value: stats.value?.byType?.valkey ?? 0, icon: "carbon:cache", accent: "default" as const },
    { label: t("monitoring.cache.engines.memcache"), value: stats.value?.byType?.memcache ?? 0, icon: "carbon:data-base", accent: "default" as const },
    { label: t("monitoring.cache.inventory.kpi.unreachable"), value: unreachableCount.value, icon: "carbon:warning-hex", accent: "error" as const, valueColor: unreachableCount.value > 0 ? "#dc2626" : undefined },
  ]);

  const highMemory = computed(() => rows.value.filter((r) => r.memoryPct >= 90));

  // ── Resource-usage bar charts (after the filter): top instances by memory
  //    and by hit rate. Hex colours only (ECharts canvas never resolves CSS vars).
  const TOP_N = 10;
  const topByMemory = computed(() =>
    [...filtered.value].sort((a, b) => b.memoryBytes - a.memoryBytes).slice(0, TOP_N),
  );
  const topByHitRate = computed(() =>
    filtered.value
      .filter((r) => r.hitRate > 0)
      .sort((a, b) => b.hitRate - a.hitRate)
      .slice(0, TOP_N),
  );
  const memoryByInstanceOption = computed<EChartsOption>(() => ({
    xAxis: { type: "category", data: topByMemory.value.map((r) => r.name) },
    yAxis: { type: "value" },
    series: [
      {
        name: t("monitoring.cache.metrics.memoryUsed"),
        type: "bar",
        data: topByMemory.value.map((r) => Math.round(r.memoryBytes)),
        itemStyle: { color: "#8b5cf6" },
      },
    ],
  }));
  const hitRateByInstanceOption = computed<EChartsOption>(() => ({
    xAxis: { type: "category", data: topByHitRate.value.map((r) => r.name) },
    yAxis: { type: "value", max: 100 },
    series: [
      {
        name: t("monitoring.cache.metrics.hitRate"),
        type: "bar",
        data: topByHitRate.value.map((r) => Number(r.hitRate.toFixed(2))),
        itemStyle: { color: "#16a34a" },
      },
    ],
  }));

  const alertBanner = computed(() => {
    const down = rows.value.filter((r) => r.status === "unreachable");
    if (down.length) {
      return {
        severity: "critical" as const,
        title: t("monitoring.cache.inventory.messages.unreachableTitle", { n: down.length }),
        description: down.map((r) => r.name).join(", "),
        count: down.length,
      };
    }
    if (highMemory.value.length) {
      return {
        severity: "warning" as const,
        title: t("monitoring.cache.inventory.messages.nearCapacityTitle", { n: highMemory.value.length }),
        description: t("monitoring.cache.inventory.messages.nearCapacityDescription", { names: highMemory.value.map((r) => r.name).join(", ") }),
        count: highMemory.value.length,
      };
    }
    const degraded = rows.value.filter((r) => r.status === "degraded");
    if (degraded.length) {
      return {
        severity: "warning" as const,
        title: t("monitoring.cache.inventory.messages.degradedTitle", { n: degraded.length }),
        description: degraded.map((r) => r.name).join(", "),
        count: degraded.length,
      };
    }
    return null;
  });

  function resetFilters() {
    search.value = "";
    typeFilter.value = [];
    statusFilter.value = [];
  }

  function goToDetail(row: InventoryRow) {
    router.push({ name: DETAIL_ROUTES[row.type], params: { id: row.id } });
  }

  onMounted(() => {
    load().catch(() => undefined);
  });

  return {
    loading,
    rows,
    stats,
    filtered,
    search,
    typeFilter,
    statusFilter,
    kpis,
    alertBanner,
    memoryByInstanceOption,
    hitRateByInstanceOption,
    formatBytes,
    formatCompact,
    resetFilters,
    goToDetail,
    reload: load,
  };
}
