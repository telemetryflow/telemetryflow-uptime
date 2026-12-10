/**
 * useUptimeStats — Summary statistics for the Uptime monitoring page.
 *
 * Computes headline KPI values (up/down/degraded/paused counts, average
 * uptime & response time) from the monitors list, fetches the org-wide SSL
 * certificate summary from ClickHouse, and wires the values into the
 * stat-panel registry cards (Rows 1–3, IDs UPT20001–UPT20016).
 *
 * Auto-syncs with the global time range (refetches SSL summary) and runs an
 * initial SSL fetch on mount.
 */

import { ref, computed, watch, onMounted, type Ref, type ComputedRef } from "vue";
import { uptimeApi } from "@/api/uptime";
import { useAppStore } from "@/store";
import type { Monitor } from "@/types/uptime";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";

export interface UptimeStatsSummary {
  up: number;
  down: number;
  degraded: number;
  paused: number;
  avgUptime: number;
  avgResponseTime: number;
  total: number;
}

export interface UseUptimeStatsOptions {
  monitors: Ref<Monitor[]>;
  total: Ref<number>;
  groupingMode: Ref<"none" | "domain" | "environment">;
}

export interface UseUptimeStatsReturn {
  stats: ComputedRef<UptimeStatsSummary>;
  sslSummary: Ref<{ total: number; nearExpiry: number; minDays: number; maxDays: number }>;
  sslDaysMap: Ref<Map<string, number>>;
  fetchSSLSummary: () => Promise<void>;
  statCardsRow1: ReturnType<typeof useStatPanelsFromRegistry>;
  statCardsRow2: ReturnType<typeof useStatPanelsFromRegistry>;
  statCardsRow3: ReturnType<typeof useStatPanelsFromRegistry>;
}

export function useUptimeStats(options: UseUptimeStatsOptions): UseUptimeStatsReturn {
  const { monitors, total, groupingMode } = options;

  const appStore = useAppStore();

  // ==================== SUMMARY COMPUTATION ====================

  const stats = computed<UptimeStatsSummary>(() => {
    const up = monitors.value.filter((m) => m.status === "up").length;
    const down = monitors.value.filter((m) => m.status === "down").length;
    const degraded = monitors.value.filter((m) => m.status === "degraded").length;
    const paused = monitors.value.filter((m) => m.status === "paused" || m.isPaused).length;
    // Derive uptime from status when stats are missing: up=100, degraded=95, down=0
    const getEffectiveUptime = (m: Monitor) =>
      m.uptimeStats?.uptime24h ?? (m.status === "up" ? 100 : m.status === "degraded" ? 95 : 0);
    const avgUptime = monitors.value.length > 0
      ? monitors.value.reduce((acc, m) => acc + getEffectiveUptime(m), 0) / monitors.value.length
      : 0;
    // Use lastResponseTime as fallback when avgResponseTime24h is missing
    const avgResponseTime = monitors.value.length > 0
      ? monitors.value.reduce((acc, m) => acc + (m.uptimeStats?.avgResponseTime24h || m.lastResponseTime || 0), 0) / monitors.value.length
      : 0;

    // Use total.value for total count (from API), monitors.value.length for current page
    // When grouping is enabled, all data is fetched so they're equal
    return {
      up,
      down,
      degraded,
      paused,
      avgUptime,
      avgResponseTime,
      total: groupingMode.value === "none" ? total.value : monitors.value.length,
    };
  });

  // ==================== STAT PANEL CARDS ====================

  // Row 1: UPT20001–UPT20004
  const statCardsRow1 = useStatPanelsFromRegistry(
    ['UPT20001', 'UPT20002', 'UPT20003', 'UPT20004'],
    {
      UPT20001: computed(() => stats.value.total),
      UPT20002: computed(() => stats.value.up),
      UPT20003: computed(() => stats.value.down),
      UPT20004: computed(() => stats.value.degraded),
    },
    undefined,
    { sizeOverride: 'default' },
  );

  // Row 2: UPT20005–UPT20008
  const statCardsRow2 = useStatPanelsFromRegistry(
    ['UPT20005', 'UPT20006', 'UPT20007', 'UPT20008'],
    {
      UPT20005: computed(() => stats.value.paused),
      UPT20006: computed(() => `${stats.value.avgUptime.toFixed(1)}`),
      UPT20007: computed(() => `${stats.value.avgResponseTime.toFixed(0)}`),
      UPT20008: computed(() => monitors.value.filter(m => m.isActive && !m.isPaused).length),
    },
    undefined,
    { sizeOverride: 'default' },
  );

  // ==================== SSL SUMMARY ====================

  // SSL stats from ClickHouse via GET /ssl-summary — real data only
  const sslSummary = ref({ total: 0, nearExpiry: 0, minDays: 0, maxDays: 0 });
  // Per-monitor SSL days map for the datatable SSL column: monitorId → days remaining
  const sslDaysMap = ref<Map<string, number>>(new Map());

  async function fetchSSLSummary() {
    try {
      const result = await uptimeApi.getSSLSummary();
      sslSummary.value = result;
      if (result.perMonitor) {
        sslDaysMap.value = new Map(result.perMonitor.map((m) => [m.monitorId, m.days]));
      }
    } catch {
      // Non-critical — keep defaults (0)
    }
  }

  // Row 3: UPT20013–UPT20016 — SSL
  const statCardsRow3 = useStatPanelsFromRegistry(
    ['UPT20013', 'UPT20014', 'UPT20015', 'UPT20016'],
    {
      UPT20013: computed(() => sslSummary.value.total),
      UPT20014: computed(() => sslSummary.value.nearExpiry),
      UPT20015: computed(() => sslSummary.value.minDays),
      UPT20016: computed(() => sslSummary.value.maxDays),
    },
    undefined,
    { sizeOverride: 'default' },
  );

  // ==================== LIFECYCLE ====================

  onMounted(() => {
    fetchSSLSummary();
  });

  // Refetch SSL summary when global time range changes
  watch(() => appStore.globalTimeRange, () => {
    fetchSSLSummary();
  }, { deep: true });

  return {
    stats,
    sslSummary,
    sslDaysMap,
    fetchSSLSummary,
    statCardsRow1,
    statCardsRow2,
    statCardsRow3,
  };
}
