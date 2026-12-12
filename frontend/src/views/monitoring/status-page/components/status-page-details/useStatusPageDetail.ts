/**
 * useStatusPageDetail — data + derivation composable for StatusPageDetailPanel.
 *
 * Owns: linked-monitor fetching, uptime stats/bars, incident timeline derivation,
 * subscriber list + mutations, and all derived computeds. Pure formatting helpers
 * are exported separately so section components can reuse them without the hook.
 */
import { ref, computed, watch, type Ref } from "vue";
import { useI18n } from "vue-i18n";
import type {
  StatusPage,
  Subscriber,
  SubscriptionType,
  NotificationType,
  IncidentImpact,
} from "@/types/statuspage";
import { useMessage } from "naive-ui";
import { OVERALL_STATUS, getStatusPageUrl, getSecureStatusPageUrl } from "@/types/statuspage";
import config from "@/config";
import { statusPageApi } from "@/api/statuspage";
import { uptimeApi } from "@/api/uptime";
import type { KeyValueItem } from "@/platform/components/data/TfoKeyValueGrid.vue";
import type {
  Monitor,
  UptimeStats,
  DailyUptimeStat,
  UptimeCheck,
  HourlyUptimeStat,
} from "@/types/uptime";
import {
  buildBarsFromHourlyStats,
  buildBarsFromChecks,
  buildBarsFromPercentage,
  fillEmptyBars,
  TIME_RANGE_OPTIONS,
  rangeToHours,
  type BarEntry,
} from "@/composables/useUptimeBars";
import { formatDateTime } from "@/utils/format";

// ==================== STATUS CONFIG ====================

export const statusConfig: Record<
  string,
  { color: string; bg: string; borderColor: string }
> = {
  operational: {
    color: "#22c55e",
    bg: "rgba(34, 197, 94, 0.1)",
    borderColor: "rgba(34, 197, 94, 0.2)",
  },
  degraded_performance: {
    color: "#f59e0b",
    bg: "rgba(245, 158, 11, 0.1)",
    borderColor: "rgba(245, 158, 11, 0.2)",
  },
  partial_outage: {
    color: "#f97316",
    bg: "rgba(249, 115, 22, 0.1)",
    borderColor: "rgba(249, 115, 22, 0.2)",
  },
  major_outage: {
    color: "#ef4444",
    bg: "rgba(239, 68, 68, 0.1)",
    borderColor: "rgba(239, 68, 68, 0.2)",
  },
  maintenance: {
    color: "#3b82f6",
    bg: "rgba(59, 130, 246, 0.1)",
    borderColor: "rgba(59, 130, 246, 0.2)",
  },
  unknown: {
    color: "#9ca3af",
    bg: "rgba(156, 163, 175, 0.1)",
    borderColor: "rgba(156, 163, 175, 0.2)",
  },
};

// ==================== PURE HELPERS ====================

export function getUptimeColor(pct: number): string {
  if (pct >= 99.9) return "#22c55e";
  if (pct >= 99) return "#84cc16";
  if (pct >= 95) return "#eab308";
  if (pct >= 90) return "#f97316";
  return "#ef4444";
}

export function formatTimestamp(ts: number): string {
  return formatDateTime(ts);
}

export function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffDay > 0) return `${diffDay}d ago`;
  if (diffHour > 0) return `${diffHour}h ago`;
  if (diffMin > 0) return `${diffMin}m ago`;
  return `${diffSec}s ago`;
}

export function getIncidentTypeColor(
  type: string,
): "error" | "success" | "warning" | "info" {
  switch (type) {
    case "firing":
      return "error";
    case "resolved":
      return "success";
    default:
      return "info";
  }
}

// Payload emitted by the subscribers section when adding a subscriber
export interface AddSubscriberPayload {
  email?: string;
  webhook_url?: string;
  subscription_type: SubscriptionType;
  notificationType: NotificationType;
}

const MS_HOUR = 3_600_000;
const MS_DAY = 86_400_000;
const TOTAL_BARS = 50;

export function useStatusPageDetail(statusPage: Ref<StatusPage | null>) {
  const { t } = useI18n();
  const message = useMessage();

  // ==================== DATA ====================

  const loading = ref(false);
  const linkedMonitors = ref<Monitor[]>([]);
  const monitorStatsMap = ref<Map<string, UptimeStats>>(new Map());
  const dailyStatsMap = ref<Map<string, DailyUptimeStat[]>>(new Map());
  const checksMap = ref<Map<string, UptimeCheck[]>>(new Map());
  const hourlyStatsMap = ref<Map<string, HourlyUptimeStat[]>>(new Map());

  // Subscribers
  const subscribers = ref<Subscriber[]>([]);
  const subscriberCount = ref(0);
  const subscriberLoading = ref(false);

  // Pagination for incident timeline
  const incidentPage = ref(1);
  const incidentPageSize = 10;

  // Time range dropdown for linked monitors bars
  const selectedBarRange = ref(24 * MS_HOUR); // default 24 hours
  const timeRangeOptions = TIME_RANGE_OPTIONS;

  // ==================== BAR GENERATION ====================

  /**
   * Build bars for a monitor — cascade through data sources.
   * Before createdAt → gray. After → forward-fill last known status.
   *
   * Priority: Hourly CH stats → Raw PG checks → All gray fallback
   */
  function buildMonitorBars(
    monitorId: string,
    rangeMs: number,
    _uptimePct: number,
  ): BarEntry[] {
    const mon = linkedMonitors.value.find((m) => m.id === monitorId);
    const createdAt = mon?.createdAt;
    let bars: BarEntry[] | undefined;

    // 1. Hourly ClickHouse stats (best — full-hour coverage via spread)
    const hourlyStats = hourlyStatsMap.value.get(monitorId);
    if (hourlyStats && hourlyStats.length > 0) {
      const hourlyBars = buildBarsFromHourlyStats(hourlyStats, rangeMs, TOTAL_BARS);
      if (hourlyBars.some((b) => b.checkCount > 0)) bars = hourlyBars;
    }
    // 2. Raw PG checks (good for very recent monitors without hourly data yet)
    if (!bars) {
      const checks = checksMap.value.get(monitorId) || [];
      if (checks.length > 0) {
        const checkBars = buildBarsFromChecks(checks, rangeMs, TOTAL_BARS);
        if (checkBars.some((b) => b.checkCount > 0)) bars = checkBars;
      }
    }
    // 3. No data — all gray bars
    if (!bars) bars = buildBarsFromPercentage(0, TOTAL_BARS, rangeMs);

    // ALWAYS fill — never return unfilled bars
    return fillEmptyBars(bars, 0, createdAt);
  }

  /**
   * Build aggregated bars across all monitors for Uptime Statistics.
   * Before earliest createdAt → gray. After → forward-fill last known status.
   */
  function buildAggregatedBars(rangeMs: number, _uptimePct: number): BarEntry[] {
    // Earliest monitor creation → bars before this stay gray
    const earliestCreatedAt =
      linkedMonitors.value.length > 0
        ? Math.min(...linkedMonitors.value.map((m) => m.createdAt))
        : undefined;
    let bars: BarEntry[] | undefined;

    // 1. Hourly ClickHouse stats (aggregated from all monitors)
    const allHourly: HourlyUptimeStat[] = [];
    for (const [, stats] of hourlyStatsMap.value) {
      allHourly.push(...stats);
    }
    if (allHourly.length > 0) {
      const hourlyBars = buildBarsFromHourlyStats(allHourly, rangeMs, TOTAL_BARS);
      if (hourlyBars.some((b) => b.checkCount > 0)) bars = hourlyBars;
    }
    // 2. Raw PG checks (aggregated from all monitors)
    if (!bars) {
      const allChecks: UptimeCheck[] = [];
      for (const [, chks] of checksMap.value) {
        allChecks.push(...chks);
      }
      if (allChecks.length > 0) {
        const checkBars = buildBarsFromChecks(allChecks, rangeMs, TOTAL_BARS);
        if (checkBars.some((b) => b.checkCount > 0)) bars = checkBars;
      }
    }
    // 3. No data — all gray bars
    if (!bars) bars = buildBarsFromPercentage(0, TOTAL_BARS, rangeMs);

    // ALWAYS fill — never return unfilled bars
    return fillEmptyBars(bars, 0, earliestCreatedAt);
  }

  // ==================== COMPUTED ====================

  // Real uptime data for linked monitors (fetched from uptime API)
  const monitorUptimeData = computed(() => {
    if (!statusPage.value) return [];

    return statusPage.value.monitors.map((m, idx) => {
      const real = linkedMonitors.value.find((rm) => rm.id === m.monitorId);
      const stats = monitorStatsMap.value.get(m.monitorId);
      const uptime =
        stats?.uptime24h ??
        real?.uptimeStats?.uptime24h ??
        (real?.status === "up" ? 100 : real?.status === "degraded" ? 95 : 0);
      const responseTime =
        stats?.avgResponseTime24h ??
        real?.uptimeStats?.avgResponseTime24h ??
        real?.lastResponseTime ??
        0;
      const bars = buildMonitorBars(m.monitorId, selectedBarRange.value, uptime);

      // SSL cert — from monitor.sslCert (real API) or undefined
      const sslDays = real?.sslCert?.daysUntilExpiry;
      const sslValid = real?.sslCert?.valid;
      const hasSsl = real && ["https", "ssl_certificate"].includes(real.type);

      return {
        id: m.monitorId,
        name: m.displayName || real?.name || `Monitor ${idx + 1}`,
        uptime,
        status:
          real?.status || (uptime >= 99 ? "up" : uptime >= 95 ? "degraded" : "down"),
        responseTime: Math.round(responseTime),
        bars,
        hasSsl,
        sslDays,
        sslValid,
      };
    });
  });

  // Flattened per-check log records across ALL linked monitors (recent-first),
  // mirroring the Monitor-detail "Log Records" table. Each row is an uptime
  // check enriched with its monitor's display name so an operator can read what
  // every probe returned (time, status, HTTP code, latency, location, error)
  // without leaving the status-page drawer.
  const logRecords = computed<Array<UptimeCheck & { monitorName: string }>>(() => {
    const nameById = new Map(
      monitorUptimeData.value.map((m) => [m.id, m.name] as const),
    );
    const rows: Array<UptimeCheck & { monitorName: string }> = [];
    for (const [monitorId, checks] of checksMap.value) {
      const monitorName =
        nameById.get(monitorId) || t("monitoring.statusPage.monitor");
      for (const c of checks) rows.push({ ...c, monitorName });
    }
    return rows.sort((a, b) => b.checkedAt - a.checkedAt);
  });

  // Incident timeline — derived from real uptime check failures (CH daily stats only)
  // Manual/seed incidents from PG are shown on the public page; this panel shows uptime-derived data
  const incidentTimeline = computed(() => {
    const items: Array<{
      id: string;
      title: string;
      status: string;
      impact: IncidentImpact;
      type: string;
      message: string;
      triggeredAt: string;
      resolvedAt?: string;
      sortTime: number;
    }> = [];

    if (statusPage.value) {
      for (const m of statusPage.value.monitors) {
        const daily = dailyStatsMap.value.get(m.monitorId);
        if (!daily) continue;
        for (const day of daily) {
          if (day.failureCount > 0) {
            const monitorName =
              m.displayName ||
              monitorUptimeData.value.find((md) => md.id === m.monitorId)?.name ||
              t("monitoring.statusPage.monitor");
            const dateTs = new Date(day.date).getTime();
            items.push({
              id: `auto-${m.monitorId}-${day.date}`,
              title: t(
                "monitoring.statusPage.incidentFailedChecks",
                { name: monitorName, n: day.failureCount },
                day.failureCount,
              ),
              status: "resolved",
              impact: (day.uptimePercentage < 90
                ? "major"
                : day.uptimePercentage < 99
                  ? "minor"
                  : "none") as IncidentImpact,
              type: "resolved",
              message: t("monitoring.statusPage.incidentChecksFailedMsg", {
                failed: day.failureCount,
                total: day.totalChecks,
                pct: day.uptimePercentage,
              }),
              triggeredAt: new Date(dateTs).toISOString(),
              resolvedAt: new Date(dateTs + 86400000).toISOString(),
              sortTime: dateTs,
            });
          }
        }
      }
    }

    return items.sort((a, b) => b.sortTime - a.sortTime);
  });

  // Paginated incident timeline
  const paginatedIncidentTimeline = computed(() => {
    const start = (incidentPage.value - 1) * incidentPageSize;
    return incidentTimeline.value.slice(start, start + incidentPageSize);
  });

  const incidentTotalPages = computed(() =>
    Math.ceil(incidentTimeline.value.length / incidentPageSize),
  );

  const pageStatus = computed(() => {
    if (!statusPage.value) return statusConfig.unknown;
    return statusConfig[statusPage.value.overallStatus] || statusConfig.unknown;
  });

  const statusInfo = computed(() => {
    if (!statusPage.value)
      return { label: t("monitoring.statusPage.unknown"), icon: "carbon:help", color: "default" };
    return OVERALL_STATUS[statusPage.value.overallStatus];
  });

  const activeIncidentCount = computed(() => {
    return statusPage.value?.activeIncidents || 0;
  });

  // Key/value summary grid — commercial-grade metadata block
  const keyValueItems = computed<KeyValueItem[]>(() => {
    const p = statusPage.value;
    if (!p) return [];
    const incidentColor = (p.activeIncidents || 0) > 0 ? "#ef4444" : "#22c55e";
    return [
      {
        label: t("monitoring.statusPage.status"),
        value: OVERALL_STATUS[p.overallStatus]?.label ?? p.overallStatus,
        icon: "carbon:status-change",
        badge: statusConfig[p.overallStatus]?.color,
      },
      {
        label: t("monitoring.statusPage.visibility"),
        value: p.isPublic ? t("monitoring.statusPage.public") : t("monitoring.statusPage.private"),
        icon: p.isPublic ? "carbon:globe" : "carbon:password",
      },
      { label: t("monitoring.statusPage.monitors"), value: p.monitors.length, icon: "carbon:application" },
      {
        label: t("monitoring.statusPage.activeIncidents"),
        value: p.activeIncidents || 0,
        icon: "carbon:warning-alt",
        badge: incidentColor,
      },
      { label: t("monitoring.statusPage.slug"), value: `/status/${p.slug}`, icon: "carbon:link", mono: true },
      { label: t("monitoring.statusPage.pageId"), value: p.id, icon: "carbon:hashtag", mono: true },
    ];
  });

  const avgMonitorUptime = computed(() => {
    if (monitorUptimeData.value.length === 0) return 100;
    const sum = monitorUptimeData.value.reduce((acc, m) => acc + m.uptime, 0);
    return sum / monitorUptimeData.value.length;
  });

  // Aggregate Uptime Statistics per time window — same barsFromChecks as status page
  const uptimeStatistics = computed(() => {
    if (monitorStatsMap.value.size === 0 && linkedMonitors.value.length === 0)
      return [];

    const windows = [
      { label: t("monitoring.statusPage.window24h"), key24: "uptime24h" as const, rangeMs: 24 * MS_HOUR },
      { label: t("monitoring.statusPage.window7d"), key24: "uptime7d" as const, rangeMs: 7 * MS_DAY },
      { label: t("monitoring.statusPage.window30d"), key24: "uptime30d" as const, rangeMs: 30 * MS_DAY },
      { label: t("monitoring.statusPage.window90d"), key24: "uptime90d" as const, rangeMs: 90 * MS_DAY },
    ];

    return windows.map((w) => {
      const uptimes: number[] = [];
      for (const [, s] of monitorStatsMap.value) {
        const val = s[w.key24];
        if (val !== undefined) uptimes.push(val);
      }
      const avg =
        uptimes.length > 0
          ? uptimes.reduce((a, b) => a + b, 0) / uptimes.length
          : 100;
      // Use hourly aggregated stats from ClickHouse — covers full time range
      const bars = buildAggregatedBars(w.rangeMs, avg);
      return {
        label: w.label,
        value: avg,
        color: getUptimeColor(avg),
        bars,
      };
    });
  });

  // ==================== METHODS ====================

  async function fetchIncidents() {
    if (!statusPage.value) return;
    loading.value = true;
    try {
      // Fetch linked monitor data (incidents are derived from uptime daily stats, not PG)
      const monitorIds = statusPage.value.monitors.map((m) => m.monitorId);
      const monitorResults = await Promise.all(
        monitorIds.map((id) => uptimeApi.getMonitor(id).catch(() => null)),
      );
      linkedMonitors.value = monitorResults.filter(
        (m): m is Monitor => m !== null,
      );

      // Fetch real uptime stats + daily stats + check history + hourly stats for each linked monitor
      if (monitorIds.length > 0) {
        const hours = rangeToHours(Math.max(selectedBarRange.value, 90 * MS_DAY)); // fetch max range for stats
        const [statsResults, dailyResults, checksResults, hourlyResults] =
          await Promise.all([
            Promise.all(
              monitorIds.map((id) => uptimeApi.getMonitorStats(id).catch(() => null)),
            ),
            Promise.all(
              monitorIds.map((id) => uptimeApi.getDailyStats(id, 100).catch(() => null)),
            ),
            Promise.all(
              monitorIds.map((id) =>
                uptimeApi
                  .getMonitorChecks(id, { limit: config.limitDataMax })
                  .catch(() => null),
              ),
            ),
            Promise.all(
              monitorIds.map((id) =>
                uptimeApi.getHourlyStats(id, hours).catch(() => null),
              ),
            ),
          ]);
        const statsMap = new Map<string, UptimeStats>();
        const dailyMap = new Map<string, DailyUptimeStat[]>();
        const chkMap = new Map<string, UptimeCheck[]>();
        const hourlyMap = new Map<string, HourlyUptimeStat[]>();
        monitorIds.forEach((id, idx) => {
          if (statsResults[idx]) statsMap.set(id, statsResults[idx]!);
          if (dailyResults[idx]) dailyMap.set(id, dailyResults[idx]!);
          if (checksResults[idx]) chkMap.set(id, checksResults[idx]!);
          if (hourlyResults[idx]) hourlyMap.set(id, hourlyResults[idx]!);
        });
        monitorStatsMap.value = statsMap;
        dailyStatsMap.value = dailyMap;
        checksMap.value = chkMap;
        hourlyStatsMap.value = hourlyMap;
      }
    } catch (error) {
      console.error("Failed to fetch status page details:", error);
    } finally {
      loading.value = false;
    }
  }

  function openPublicPage() {
    if (!statusPage.value) return;
    const url = getStatusPageUrl(statusPage.value);
    window.open(url, "_blank");
  }

  /**
   * Copy the SECURE, unguessable share link (token URL) to the clipboard.
   * Falls back gracefully when the page has no token or the clipboard API is
   * unavailable.
   */
  async function copySecureLink() {
    if (!statusPage.value) return;
    const url = getSecureStatusPageUrl(statusPage.value);
    if (!url) {
      message.warning(t("monitoring.statusPage.noSecureLink"));
      return;
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        throw new Error("clipboard unavailable");
      }
      message.success(t("monitoring.statusPage.secureLinkCopied"));
    } catch {
      message.error(t("monitoring.statusPage.copyFailed"));
    }
  }

  async function fetchSubscribers() {
    if (!statusPage.value) return;
    subscriberLoading.value = true;
    try {
      const result = await statusPageApi.listSubscribers(statusPage.value.id);
      subscribers.value = result.data;
      subscriberCount.value = result.total;
    } catch (error) {
      console.error("Failed to fetch subscribers:", error);
    } finally {
      subscriberLoading.value = false;
    }
  }

  async function handleRemoveSubscriber(subscriberId: string) {
    if (!statusPage.value) return;
    try {
      await statusPageApi.removeSubscriber(statusPage.value.id, subscriberId);
      subscribers.value = subscribers.value.filter((s) => s.id !== subscriberId);
      subscriberCount.value = Math.max(0, subscriberCount.value - 1);
    } catch (error) {
      console.error("Failed to remove subscriber:", error);
    }
  }

  async function handleAddSubscriber(payload: AddSubscriberPayload) {
    if (!statusPage.value) return;
    try {
      await statusPageApi.addSubscriber(statusPage.value.id, payload);
      await fetchSubscribers();
    } catch (error) {
      console.error("Failed to add subscriber:", error);
    }
  }

  // ==================== WATCH ====================

  watch(
    statusPage,
    (newPage) => {
      if (newPage) {
        fetchIncidents();
        fetchSubscribers();
      } else {
        linkedMonitors.value = [];
        monitorStatsMap.value = new Map();
        dailyStatsMap.value = new Map();
        checksMap.value = new Map();
        hourlyStatsMap.value = new Map();
        subscribers.value = [];
        subscriberCount.value = 0;
        incidentPage.value = 1;
      }
    },
    { immediate: true },
  );

  return {
    // state
    loading,
    selectedBarRange,
    timeRangeOptions,
    incidentPage,
    subscribers,
    subscriberCount,
    subscriberLoading,
    // computed
    monitorUptimeData,
    logRecords,
    incidentTimeline,
    paginatedIncidentTimeline,
    incidentTotalPages,
    pageStatus,
    statusInfo,
    activeIncidentCount,
    keyValueItems,
    avgMonitorUptime,
    uptimeStatistics,
    // methods
    openPublicPage,
    copySecureLink,
    handleRemoveSubscriber,
    handleAddSubscriber,
  };
}
