<script setup lang="ts">
/**
 * UptimeGraphs.vue
 *
 * Two graphs driven by RegistryGraphPanel:
 *   UPT10017 — Response Time per URL (time-series, avg response time ms per monitor, success only)
 *   UPT10018 — SSL Days Remaining per URL (bar chart, latest value per monitor, color-coded by severity)
 *
 * Data source: real ClickHouse materialized views via backend API.
 * No mock fallback — data comes from real ingestion only.
 */

import { computed, ref, watch, onMounted, onUnmounted } from "vue";
import { useI18n } from "vue-i18n";
import TfoRegistryGraph from "@/platform/components/charts/TfoRegistryGraph.vue";
import { TfoSectionCard } from "@/platform";
import { uptimeApi } from "@/api/uptime";
import { SERIES_COLORS } from "@/utils";
import { useAppStore } from "@/store";
import { config } from "@/config";
import type { UptimeCheck } from "@/types/uptime";
import type { Monitor } from "@/types/uptime";
import type { ChartSeries } from "@/types/dashboard";

interface Props {
  /** All currently loaded monitors (used in "all monitors" mode). */
  monitors: Monitor[];
  /** When set, both graphs are scoped to this single monitor. */
  monitor?: Monitor | null;
}

const props = defineProps<Props>();
const appStore = useAppStore();
const { t } = useI18n();

// ─── Time window (derived from global time range) ────────────────────────────

const hours = computed(() => {
  const diffMs = appStore.globalTimeRange.end - appStore.globalTimeRange.start;
  return Math.max(1, Math.round(diffMs / 3_600_000));
});

// ─── Data stores ─────────────────────────────────────────────────────────────

interface HourlyStat {
  hour: string;
  successCount: number;
  totalChecks: number;
  avgResponseTimeMs: number;
}
interface SSLPoint {
  hour: string;
  minSslDays: number;
}
const hourlyData = ref<Map<string, HourlyStat[]>>(new Map());
const checkData = ref<Map<string, UptimeCheck[]>>(new Map());
const sslData = ref<Map<string, SSLPoint[]>>(new Map());
const loading = ref(false);

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Monitors to show series for (max 10 to keep charts readable). */
const targetMonitors = computed(() =>
  props.monitor ? [props.monitor] : props.monitors.slice(0, 10),
);

/** Series label matching the "VM name (short-id)" convention. */
function seriesLabel(m: Monitor): string {
  try {
    return `${new URL(m.url).hostname} (${m.id.slice(0, 8)})`;
  } catch {
    return `${m.name} (${m.id.slice(0, 8)})`;
  }
}

/** True if monitor type can carry SSL data. */
function isSslMonitor(m: Monitor): boolean {
  return m.type === "https" || m.type === "ssl_certificate";
}

// ─── Fetch ────────────────────────────────────────────────────────────────────

async function fetchData() {
  const targets = targetMonitors.value;
  if (targets.length === 0) return;

  // Fetch at least 24h of hourly data so there are enough points for a chart line
  const h = Math.max(24, hours.value);
  loading.value = true;
  try {
    await Promise.all(
      targets.map(async (m) => {
        // Raw checks — for response time series (same source as detail minigraph)
        try {
          const checks = await uptimeApi.getMonitorChecks(m.id, { limit: config.limitDataMax });
          checkData.value = new Map(checkData.value).set(m.id, checks);
        } catch (err) {
          console.warn(`[UptimeGraphs] Failed to fetch checks for ${m.id}:`, err);
        }

        // Uptime hourly stats — kept for potential future use
        try {
          const rows = await uptimeApi.getHourlyStats(m.id, h);
          hourlyData.value = new Map(hourlyData.value).set(
            m.id,
            rows.map((r) => ({
              hour: r.hour,
              successCount: r.successCount,
              totalChecks: r.totalChecks,
              avgResponseTimeMs: r.avgResponseTimeMs ?? 0,
            })),
          );
        } catch {
          // Silently ignore per-monitor fetch errors
        }

        // SSL trend — only for HTTPS / ssl_certificate monitors
        if (isSslMonitor(m)) {
          try {
            const pts = await uptimeApi.getSSLTrend(m.id, h);
            sslData.value = new Map(sslData.value).set(m.id, pts);
          } catch {
            // Silently ignore
          }
        }
      }),
    );
  } finally {
    loading.value = false;
  }
}

// Re-fetch when monitors or global time range changes
watch(
  () =>
    [
      targetMonitors.value.map((m) => m.id).join(","),
      appStore.globalTimeRange.start,
      appStore.globalTimeRange.end,
    ] as const,
  fetchData,
  { immediate: true },
);

// Auto-refresh timer driven by the global refresh interval
let refreshTimer: ReturnType<typeof setInterval> | null = null;
function startRefreshTimer() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (appStore.refreshInterval > 0) {
    refreshTimer = setInterval(() => fetchData(), appStore.refreshInterval);
  }
}
onMounted(() => startRefreshTimer());
onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer);
});
watch(() => appStore.refreshInterval, () => startRefreshTimer());

// ─── Uptime series ────────────────────────────────────────────────────────────

const uptimeSeries = computed((): ChartSeries[] | undefined => {
  const { start, end } = appStore.globalTimeRange;
  const result = targetMonitors.value
    .map((m, i) => {
      const checks = checkData.value.get(m.id) ?? [];
      // Use raw checks (same as detail minigraph) — filter by time range + success only
      const data: [number, number][] = checks
        .filter((c) => c.checkedAt >= start && c.checkedAt <= end)
        .sort((a, b) => a.checkedAt - b.checkedAt)
        .map((c) => [c.checkedAt, c.status === "success" ? c.responseTime : 0] as [number, number]);
      return {
        name: seriesLabel(m),
        data,
        color: SERIES_COLORS[i % SERIES_COLORS.length],
      } as ChartSeries;
    })
    .filter((s) => s.data.length > 0);
  return result.length ? result : undefined;
});

// ─── SSL series (bar chart — one bar per URL, latest value) ───────────────────

/** Color based on SSL days remaining severity. */
function sslColor(days: number): string {
  if (days <= 0) return "#ef4444"; // expired — red
  if (days < 7) return "#f97316"; // critical — orange
  if (days < 30) return "#f59e0b"; // warning — amber
  return "#10b981"; // safe — green
}

const sslSeries = computed((): ChartSeries[] | undefined => {
  // ONE bar series PER DOMAIN so the X-axis is the domain list AND the bottom
  // legend enumerates every domain (each with its own colour). Each series
  // carries a full-length data array with its value only at its own category
  // index (null elsewhere), so ECharts places each domain's bar on its own
  // X-axis hostname instead of stacking them at category 0 (the old
  // "menumpuk" bug that a single multi-point series reintroduced in the
  // legend as a single "SSL Days" entry).
  const monitors = targetMonitors.value.filter(isSslMonitor);
  const labels = monitors.map((m) => {
    try {
      return new URL(m.url).hostname;
    } catch {
      return m.name;
    }
  });

  const seriesList = monitors
    .map((m, i) => {
      const pts = sslData.value.get(m.id) ?? [];
      const latestDays = pts.length > 0 ? pts[pts.length - 1].minSslDays : -1;
      if (latestDays < 0) return null;
      // full-length data: value at own index, null elsewhere → own bar slot
      const data = labels.map((_, idx) => (idx === i ? latestDays : null));
      return {
        name: labels[i],
        data,
        type: "bar",
        // Unique colour per domain so the legend reads as a domain list; the
        // severity is still conveyed by the bar's own value + tooltip.
        color: sslColor(latestDays),
        // Value-per-domain shown on top of each bar ("{n}d").
        label: {
          show: true,
          position: "top",
          formatter: `${latestDays}d`,
          fontSize: 10,
          color: "#94a3b8",
        },
      } as unknown as ChartSeries;
    })
    .filter((s): s is ChartSeries => s !== null);

  return seriesList.length ? seriesList : undefined;
});

/** Category labels for the SSL bar chart — one per monitor (hostname). */
const sslCategoryLabels = computed(() =>
  targetMonitors.value
    .filter(isSslMonitor)
    .map((m) => {
      try {
        return new URL(m.url).hostname;
      } catch {
        return m.name;
      }
    }),
);

// ─── Collapsed state ─────────────────────────────────────────────────────────

const collapsed = ref(false);
const isFiltered = computed(() => !!props.monitor);
const filterLabel = computed(() => {
  if (!props.monitor) return "";
  try {
    return new URL(props.monitor.url).hostname;
  } catch {
    return props.monitor.name;
  }
});
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.uptime.graphs.title')"
    icon="carbon:activity"
    v-model:collapsed="collapsed"
  >
    <template #title-extra>
      <span
        v-if="isFiltered"
        class="section-badge badge-primary filter-inline-badge"
      >
        <TfoIcon
          icon="carbon:filter"
          style="font-size: 11px; margin-right: 4px"
        />
        {{ filterLabel }}
      </span>
    </template>
    <template #actions>
      <span class="section-badge badge-info">
        <span class="badge-number">2</span> {{ t('monitoring.uptime.graphs.graphsLabel') }}
      </span>
    </template>

    <div class="graphs-grid">
      <!-- Uptime % per URL — data from uptime monitor checks/hourly-stats, not
           the generic telemetry graph API (absent in this deployment). -->
      <TfoRegistryGraph
        graph-id="UPT10017"
        :height="400"
        caller-driven
        :override-series="uptimeSeries"
        :override-loading="loading"
      />

      <!-- SSL Days Remaining per URL -->
      <TfoRegistryGraph
        graph-id="UPT10018"
        :height="400"
        caller-driven
        :override-series="sslSeries"
        :override-loading="loading"
        :category-labels="sslCategoryLabels"
      />
    </div>
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/uptime/components/UptimeGraphs.scss"></style>
