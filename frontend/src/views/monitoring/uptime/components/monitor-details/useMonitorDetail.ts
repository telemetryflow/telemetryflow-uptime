/**
 * useMonitorDetail — data + derived state for the Monitor Detail drawer.
 *
 * Owns the monitor's own fetch (checks / stats / daily / hourly / ssl-trend),
 * the auto-refresh timer, and every heavy computed derived from that data
 * (uptime bars, check history, response-time series, SSL cert info, events,
 * alert history, notification channels). Presentational sub-sections receive
 * these values via props so the panel shell stays thin.
 *
 * This is a pure extraction of the logic that previously lived inline in
 * MonitorDetailPanel.vue — behaviour is preserved verbatim.
 */
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { useI18n } from "vue-i18n";
import type { Ref } from "vue";
import type {
  Monitor,
  UptimeCheck,
  UptimeStats,
  DailyUptimeStat,
  HourlyUptimeStat,
} from "@/types/uptime";
import { MONITOR_TYPES, UPTIME_COLORS } from "@/types/uptime";
import {
  buildBarsFromHourlyStats,
  buildBarsFromChecks,
  buildBarsFromPercentage,
  fillEmptyBars,
  type BarEntry,
} from "@/composables/useUptimeBars";
import { uptimeApi } from "@/api/uptime";
import type { KeyValueItem } from "@/platform/components/data/TfoKeyValueGrid.vue";
import { generateChartSeries } from "@/utils/telemetry";
import config from "@/config";
import { useAlertsStore, useAppStore } from "@/store";
import { getChannelIcon } from "@/utils";
import { formatDateTime } from "@/utils/format";

// ==================== TYPES ====================

export interface MonitorEvent {
  type: string;
  message: string;
  source: string;
  count: number;
  lastSeen: string;
  severity: "error" | "warning" | "info" | "success";
}

export interface AlertHistoryItem {
  id: string;
  type: "firing" | "resolved" | "acknowledged";
  severity: "critical" | "warning" | "info";
  title: string;
  message: string;
  triggeredAt: string;
  resolvedAt?: string;
  acknowledgedBy?: string;
  duration?: string;
}

interface UseMonitorDetailProps {
  show: boolean;
  monitor: Monitor | null;
}

// ==================== FORMATTERS (pure) ====================

export function formatTimestamp(ts: number): string {
  return formatDateTime(ts);
}

export function formatInterval(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  return `${Math.floor(seconds / 3600)}h`;
}

export function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffDay > 0) return `${diffDay}d${diffHour % 24}h ago`;
  if (diffHour > 0) return `${diffHour}h${diffMin % 60}m ago`;
  if (diffMin > 0) return `${diffMin}m${diffSec % 60}s ago`;
  return `${diffSec}s ago`;
}

function getUptimeColor(pct: number): string {
  if (pct >= 99) return UPTIME_COLORS.up; // Green
  if (pct >= 90) return UPTIME_COLORS.issues; // Orange
  return UPTIME_COLORS.down; // Red
}

function formatIncidentDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m`;
  return `${seconds}s`;
}

export function getAlertTypeColor(
  type: string,
): "error" | "success" | "warning" | "info" {
  switch (type) {
    case "firing":
      return "error";
    case "resolved":
      return "success";
    case "acknowledged":
      return "warning";
    default:
      return "info";
  }
}

export function getAlertSeverityColor(severity: string): string {
  switch (severity) {
    case "critical":
      return "#ef4444";
    case "warning":
      return "#f59e0b";
    default:
      return "#06b6d4";
  }
}

type ChannelType =
  | "email"
  | "slack"
  | "discord"
  | "msteams"
  | "zoom"
  | "telegram"
  | "webhook"
  | "pagerduty"
  | "opsgenie";

export function getChannelColor(type: string): { color: string; bg: string } {
  const colors: Record<ChannelType, { color: string; bg: string }> = {
    email: { color: "#3b82f6", bg: "rgba(59, 130, 246, 0.1)" },
    slack: { color: "#e01e5a", bg: "rgba(224, 30, 90, 0.1)" },
    discord: { color: "#5865f2", bg: "rgba(88, 101, 242, 0.1)" },
    msteams: { color: "#6264a7", bg: "rgba(98, 100, 167, 0.1)" },
    zoom: { color: "#2d8cff", bg: "rgba(45, 140, 255, 0.1)" },
    telegram: { color: "#26a5e4", bg: "rgba(38, 165, 228, 0.1)" },
    webhook: { color: "#f59e0b", bg: "rgba(245, 158, 11, 0.1)" },
    pagerduty: { color: "#06ac38", bg: "rgba(6, 172, 56, 0.1)" },
    opsgenie: { color: "#2684ff", bg: "rgba(38, 132, 255, 0.1)" },
  };
  return colors[type as ChannelType] || { color: "#6b7280", bg: "rgba(107, 114, 128, 0.1)" };
}

export { getChannelIcon };

// Green=Up, Red=Down, Orange=Degraded/Pending, Gray=Paused/Unknown
const statusConfig: Record<
  string,
  { color: string; bg: string; borderColor: string }
> = {
  up: {
    color: UPTIME_COLORS.up,
    bg: "rgba(34, 197, 94, 0.1)",
    borderColor: "rgba(34, 197, 94, 0.2)",
  },
  degraded: {
    color: UPTIME_COLORS.issues,
    bg: "rgba(245, 158, 11, 0.1)",
    borderColor: "rgba(245, 158, 11, 0.2)",
  },
  down: {
    color: UPTIME_COLORS.down,
    bg: "rgba(239, 68, 68, 0.1)",
    borderColor: "rgba(239, 68, 68, 0.2)",
  },
  pending: {
    color: UPTIME_COLORS.issues,
    bg: "rgba(245, 158, 11, 0.1)",
    borderColor: "rgba(245, 158, 11, 0.2)",
  },
  paused: {
    color: UPTIME_COLORS.noData,
    bg: "rgba(156, 163, 175, 0.1)",
    borderColor: "rgba(156, 163, 175, 0.2)",
  },
  unknown: {
    color: UPTIME_COLORS.noData,
    bg: "rgba(156, 163, 175, 0.1)",
    borderColor: "rgba(156, 163, 175, 0.2)",
  },
};

// ==================== COMPOSABLE ====================

export function useMonitorDetail(props: UseMonitorDetailProps) {
  const { t } = useI18n();
  const appStore = useAppStore();
  const alertsStore = useAlertsStore();
  const mockTimeOpts = computed(() => ({
    start: appStore.globalTimeRange.start,
    end: appStore.globalTimeRange.end,
  }));

  // ==================== DATA ====================
  const loading = ref(false);
  const checks = ref<UptimeCheck[]>([]);
  const stats = ref<UptimeStats | null>(null);
  const dailyStats = ref<DailyUptimeStat[]>([]);
  const hourlyStats = ref<HourlyUptimeStat[]>([]);
  // Latest SSL days from ClickHouse trend — fallback when PG checks have no ssl_info
  const sslTrendDays = ref<number | null>(null);

  // ==================== EVENTS - Derived from real check data ====================
  const monitorEvents = computed<MonitorEvent[]>(() => {
    if (!props.monitor) return [];

    // PENDING monitors — creation event only
    if (props.monitor.status === "pending") {
      const createdAt = props.monitor.createdAt
        ? new Date(props.monitor.createdAt).toISOString()
        : new Date().toISOString();
      return [
        {
          type: "MonitorCreated",
          message: t("monitoring.uptime.detail.events.created", { name: props.monitor.name }),
          source: "api-gateway",
          count: 1,
          lastSeen: createdAt,
          severity: "info" as const,
        },
      ];
    }

    const events: MonitorEvent[] = [];
    const checkData = checks.value;

    if (checkData.length === 0) {
      events.push({
        type: "MonitorActive",
        message: t("monitoring.uptime.detail.events.active", { name: props.monitor.name }),
        source: "uptime-service",
        count: 1,
        lastSeen: new Date().toISOString(),
        severity: "info",
      });
      return events;
    }

    // Sort checks newest first
    const sorted = [...checkData].sort((a, b) => b.checkedAt - a.checkedAt);

    // Aggregate counts from real check data
    const failedChecks = sorted.filter((c) => c.status === "failure");
    const timeoutChecks = sorted.filter((c) => c.status === "timeout");
    const errorChecks = sorted.filter((c) => c.status === "error");
    const successChecks = sorted.filter((c) => c.status === "success");

    // Failure events from actual data
    if (failedChecks.length > 0) {
      const last = failedChecks[0];
      const statusCode = last.statusCode ? ` (HTTP ${last.statusCode})` : "";
      events.push({
        type: "CheckFailed",
        message: t("monitoring.uptime.detail.events.checkFailed", {
          error: last.error || last.message || t("monitoring.uptime.detail.events.serverError"),
          http: statusCode,
          rt: last.responseTime,
          region: last.region || t("monitoring.uptime.detail.events.unknownRegion"),
        }),
        source: last.region ? `uptime-checker-${last.region}` : "uptime-checker",
        count: failedChecks.length,
        lastSeen: new Date(last.checkedAt).toISOString(),
        severity: "error",
      });
    }

    if (timeoutChecks.length > 0) {
      const last = timeoutChecks[0];
      events.push({
        type: "CheckTimeout",
        message: t("monitoring.uptime.detail.events.checkTimeout", {
          timeout: props.monitor.timeout,
          n: timeoutChecks.length,
        }),
        source: last.region ? `uptime-checker-${last.region}` : "uptime-checker",
        count: timeoutChecks.length,
        lastSeen: new Date(last.checkedAt).toISOString(),
        severity: "warning",
      });
    }

    if (errorChecks.length > 0) {
      const last = errorChecks[0];
      events.push({
        type: "CheckError",
        message: t("monitoring.uptime.detail.events.checkError", {
          error: last.error || last.message || t("monitoring.uptime.detail.events.checkErrorFallback"),
          n: errorChecks.length,
        }),
        source: last.region ? `uptime-checker-${last.region}` : "uptime-checker",
        count: errorChecks.length,
        lastSeen: new Date(last.checkedAt).toISOString(),
        severity: "error",
      });
    }

    // Detect recovery (transition from failure → success)
    for (let i = 0; i < sorted.length - 1; i++) {
      const current = sorted[i];
      const older = sorted[i + 1];
      if (
        current.status === "success" &&
        ["failure", "timeout", "error"].includes(older.status)
      ) {
        events.push({
          type: "RecoveredFromFailure",
          message: t("monitoring.uptime.detail.events.recovered", {
            rt: current.responseTime,
            status: current.statusCode || "OK",
            previous: older.status,
          }),
          source: current.region ? `uptime-checker-${current.region}` : "uptime-checker",
          count: 1,
          lastSeen: new Date(current.checkedAt).toISOString(),
          severity: "success",
        });
        break; // Only show most recent recovery
      }
    }

    // Latest successful check summary
    if (successChecks.length > 0) {
      const latest = successChecks[0];
      const avgResponse = Math.round(
        successChecks.reduce((sum, c) => sum + c.responseTime, 0) / successChecks.length,
      );
      events.push({
        type: "HealthCheckPassed",
        message: t("monitoring.uptime.detail.events.healthPassed", {
          rt: latest.responseTime,
          status: latest.statusCode || 200,
          avg: avgResponse,
          n: successChecks.length,
        }),
        source: latest.region ? `uptime-checker-${latest.region}` : "uptime-checker",
        count: successChecks.length,
        lastSeen: new Date(latest.checkedAt).toISOString(),
        severity: "success",
      });
    }

    // Monitor config info
    events.push({
      type: "MonitorConfig",
      message: t("monitoring.uptime.detail.events.config", {
        interval: props.monitor.interval,
        timeout: props.monitor.timeout,
        retries: props.monitor.retries,
        type: props.monitor.type.toUpperCase(),
      }),
      source: "api-gateway",
      count: 1,
      lastSeen: new Date(props.monitor.updatedAt).toISOString(),
      severity: "info",
    });

    return events;
  });

  // ==================== ALERT HISTORY - Derived from real check data ====================
  const alertHistory = computed<AlertHistoryItem[]>(() => {
    if (!props.monitor) return [];
    if (props.monitor.status === "pending") return [];

    const checkData = checks.value;
    if (checkData.length === 0) return [];

    // Sort oldest first for incident detection
    const sorted = [...checkData].sort((a, b) => a.checkedAt - b.checkedAt);
    const incidents: AlertHistoryItem[] = [];
    let incidentStart: UptimeCheck | null = null;
    let incidentChecks: UptimeCheck[] = [];

    for (const check of sorted) {
      const isFailure = ["failure", "timeout", "error"].includes(check.status);

      if (isFailure) {
        if (!incidentStart) {
          incidentStart = check;
          incidentChecks = [check];
        } else {
          incidentChecks.push(check);
        }
      } else if (incidentStart) {
        // Incident resolved
        const durationMs = check.checkedAt - incidentStart.checkedAt;
        const firstError = incidentStart.error || incidentStart.message || t("monitoring.uptime.detail.alerts.checkFailedFallback");
        const failureTypes = [...new Set(incidentChecks.map((c) => c.status))];
        const regions = [...new Set(incidentChecks.map((c) => c.region).filter(Boolean))];

        incidents.push({
          id: `incident-${incidentStart.checkedAt}`,
          type: "resolved",
          severity: failureTypes.includes("failure") ? "critical" : "warning",
          title: failureTypes.includes("failure")
            ? t("monitoring.uptime.detail.alerts.downTitle", { n: incidentChecks.length })
            : t("monitoring.uptime.detail.alerts.degradedTitle", { n: incidentChecks.length, types: failureTypes.join("/") }),
          message: t("monitoring.uptime.detail.alerts.resolvedMessage", {
            error: firstError,
            n: incidentChecks.length,
            regions: regions.join(", ") || t("monitoring.uptime.detail.alerts.unknown"),
            rt: check.responseTime,
          }),
          triggeredAt: new Date(incidentStart.checkedAt).toISOString(),
          resolvedAt: new Date(check.checkedAt).toISOString(),
          duration: formatIncidentDuration(durationMs),
        });

        incidentStart = null;
        incidentChecks = [];
      }
    }

    // Handle ongoing incident
    if (incidentStart) {
      const durationMs = Date.now() - incidentStart.checkedAt;
      const firstError = incidentStart.error || incidentStart.message || t("monitoring.uptime.detail.alerts.checkFailedFallback");
      const failureTypes = [...new Set(incidentChecks.map((c) => c.status))];

      incidents.push({
        id: `incident-${incidentStart.checkedAt}`,
        type: "firing",
        severity: failureTypes.includes("failure") ? "critical" : "warning",
        title: failureTypes.includes("failure")
          ? t("monitoring.uptime.detail.alerts.downTitle", { n: incidentChecks.length })
          : t("monitoring.uptime.detail.alerts.degradedTitle", { n: incidentChecks.length, types: failureTypes.join("/") }),
        message: t("monitoring.uptime.detail.alerts.firingMessage", {
          error: firstError,
          duration: formatIncidentDuration(durationMs),
          n: incidentChecks.length,
        }),
        triggeredAt: new Date(incidentStart.checkedAt).toISOString(),
      });
    }

    // Newest first
    return incidents.reverse();
  });

  // ==================== CHANNELS ====================
  const monitorChannels = computed(() => {
    if (!props.monitor?.notificationChannels?.length) return [];
    return props.monitor.notificationChannels
      .map((id) => alertsStore.notificationChannels.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
  });

  // ==================== COMPUTED ====================
  const monitorStatus = computed(() => {
    if (!props.monitor) return statusConfig.unknown;
    return statusConfig[props.monitor.status] || statusConfig.unknown;
  });

  const typeInfo = computed(() => {
    if (!props.monitor)
      return { label: t("monitoring.uptime.detail.unknown"), icon: "carbon:help", color: "default" };
    return MONITOR_TYPES[props.monitor.type];
  });

  // Key/value summary grid — commercial-grade metadata block
  const keyValueItems = computed<KeyValueItem[]>(() => {
    const m = props.monitor;
    if (!m) return [];
    const statusColor =
      m.status === "up" ? "#22c55e" : m.status === "down" ? "#ef4444" : "#f59e0b";
    return [
      { label: t("monitoring.uptime.detail.kv.status"), value: m.status.toUpperCase(), icon: "carbon:status-change", badge: statusColor },
      { label: t("monitoring.uptime.detail.kv.type"), value: (MONITOR_TYPES[m.type]?.label ?? m.type).toString(), icon: "carbon:tag" },
      { label: t("monitoring.uptime.detail.kv.interval"), value: `${m.interval}s`, icon: "carbon:timer" },
      { label: t("monitoring.uptime.detail.kv.timeout"), value: `${m.timeout}s`, icon: "carbon:time" },
      { label: t("monitoring.uptime.detail.kv.retries"), value: m.retries, icon: "carbon:reset" },
      { label: t("monitoring.uptime.detail.kv.monitorId"), value: m.id, icon: "carbon:hashtag", mono: true },
    ];
  });

  // Parse URL info
  const urlInfo = computed(() => {
    if (!props.monitor) return null;
    try {
      const url = new URL(props.monitor.url);
      return {
        protocol: url.protocol.replace(":", ""),
        hostname: url.hostname,
        port: url.port || (url.protocol === "https:" ? "443" : url.protocol === "http:" ? "80" : ""),
        pathname: url.pathname || "/",
        fullUrl: props.monitor.url,
      };
    } catch {
      return {
        protocol: props.monitor.type,
        hostname: props.monitor.url,
        port: "",
        pathname: "/",
        fullUrl: props.monitor.url,
      };
    }
  });

  // Uptime percentages for progress bars — uses ClickHouse hourly stats
  const uptimeData = computed(() => {
    const s = stats.value || props.monitor?.uptimeStats;
    // No data for PENDING monitors that have never been checked
    if (props.monitor?.status === "pending") return [];

    // If no stats from API but monitor has active status, derive from status
    if (!s && props.monitor) {
      const isActive = ["up", "down", "degraded"].includes(props.monitor.status);
      if (!isActive) return [];
      const uptime = props.monitor.status === "up" ? 100 : props.monitor.status === "degraded" ? 95 : 0;
      const createdAtFallback = props.monitor.createdAt;
      const MS_HOUR_F = 3600000;
      const MS_DAY_F = 86400000;
      return [
        { label: "24 Hours", value: uptime, color: getUptimeColor(uptime), bars: fillEmptyBars(buildBarsFromPercentage(uptime, 50, 24 * MS_HOUR_F), 0, createdAtFallback) },
        { label: "7 Days", value: uptime, color: getUptimeColor(uptime), bars: fillEmptyBars(buildBarsFromPercentage(uptime, 50, 7 * MS_DAY_F), 0, createdAtFallback) },
        { label: "30 Days", value: uptime, color: getUptimeColor(uptime), bars: fillEmptyBars(buildBarsFromPercentage(uptime, 50, 30 * MS_DAY_F), 0, createdAtFallback) },
        { label: "90 Days", value: uptime, color: getUptimeColor(uptime), bars: fillEmptyBars(buildBarsFromPercentage(uptime, 50, 90 * MS_DAY_F), 0, createdAtFallback) },
      ];
    }

    if (!s) return [];

    const MS_HOUR = 3600000;
    const MS_DAY = 86400000;
    const TOTAL_BARS = 50;

    // Build bars — cascade: hourly CH stats → raw PG checks → gray fallback
    // Before createdAt → gray, after → forward-fill last known status
    const createdAt = props.monitor?.createdAt;
    const buildWindowBars = (rangeMs: number, _uptimePct: number): BarEntry[] => {
      let bars: BarEntry[] | undefined;

      // 1. Hourly ClickHouse stats (best — full-hour coverage via spread)
      const hourly = hourlyStats.value;
      if (hourly.length > 0) {
        const hourlyBars = buildBarsFromHourlyStats(hourly, rangeMs, TOTAL_BARS);
        if (hourlyBars.some((b) => b.checkCount > 0)) bars = hourlyBars;
      }
      // 2. Raw PG checks (good for very recent monitors without hourly data yet)
      if (!bars && checks.value.length > 0) {
        const checkBars = buildBarsFromChecks(checks.value, rangeMs, TOTAL_BARS);
        if (checkBars.some((b) => b.checkCount > 0)) bars = checkBars;
      }
      // 3. No data — all gray bars
      if (!bars) bars = buildBarsFromPercentage(0, TOTAL_BARS, rangeMs);

      // ALWAYS fill — never return unfilled bars
      return fillEmptyBars(bars, 0, createdAt);
    };

    return [
      { label: "24 Hours", value: s.uptime24h, color: getUptimeColor(s.uptime24h), bars: buildWindowBars(24 * MS_HOUR, s.uptime24h) },
      { label: "7 Days", value: s.uptime7d, color: getUptimeColor(s.uptime7d), bars: buildWindowBars(7 * MS_DAY, s.uptime7d) },
      { label: "30 Days", value: s.uptime30d, color: getUptimeColor(s.uptime30d), bars: buildWindowBars(30 * MS_DAY, s.uptime30d) },
      { label: "90 Days", value: s.uptime90d, color: getUptimeColor(s.uptime90d), bars: buildWindowBars(90 * MS_DAY, s.uptime90d) },
    ];
  });

  // Check history bars (last 40 checks)
  const checkHistoryBars = computed(() => {
    if (!checks.value.length) {
      // No check data — gray bars
      return Array.from({ length: 40 }, () => ({
        success: false,
        color: UPTIME_COLORS.noData,
        timestamp: undefined,
        responseTime: undefined,
        empty: true,
      }));
    }
    return checks.value.slice(0, 40).map((c) => ({
      success: c.status === "success",
      color:
        c.status === "success"
          ? UPTIME_COLORS.up
          : c.status === "failure"
            ? UPTIME_COLORS.down
            : UPTIME_COLORS.issues,
      timestamp: c.checkedAt,
      responseTime: c.responseTime,
      empty: false,
    }));
  });

  // Check history badges — duration + count
  const checkHistoryBadges = computed(() => {
    const c = checks.value;
    if (!c.length) return { count: 0, duration: t("monitoring.uptime.detail.noDataShort"), oldest: "", newest: "" };
    const sorted = [...c].sort((a, b) => a.checkedAt - b.checkedAt);
    const oldest = sorted[0].checkedAt;
    const newest = sorted[sorted.length - 1].checkedAt;
    const spanMs = newest - oldest;
    const mins = Math.floor(spanMs / 60_000);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);
    let duration: string;
    if (days > 0) duration = `${days}d ${hours % 24}h`;
    else if (hours > 0) duration = `${hours}h ${mins % 60}m`;
    else duration = `${mins}m`;
    return {
      count: c.length,
      duration,
      oldest: formatTimestamp(oldest),
      newest: formatTimestamp(newest),
    };
  });

  // Response time chart series — derived from real check data
  const responseTimeSeries = computed(() => {
    if (!props.monitor) return [];
    if (props.monitor.status === "pending") return [];

    const checkData = checks.value;
    if (checkData.length > 0) {
      // Build series from real check response times
      const sorted = [...checkData].sort((a, b) => a.checkedAt - b.checkedAt);
      const data: Array<[number, number]> = sorted.map((c) => [c.checkedAt, c.responseTime]);
      return [{ name: props.monitor.name, data }];
    }

    if (config.useMock) {
      const baseValue =
        stats.value?.avgResponseTime24h ||
        props.monitor.uptimeStats?.avgResponseTime24h ||
        props.monitor.lastResponseTime ||
        0;
      if (baseValue <= 0) return [];
      return [generateChartSeries(props.monitor.name, baseValue, baseValue * 0.2, mockTimeOpts.value)];
    }
    // Real: no check data available yet
    return [];
  });

  // ==================== SSL CERTIFICATE ====================
  /**
   * SSL cert info — sourced from:
   * 1. Latest check.sslInfo  (real API, from uptime_checks table)
   * 2. monitor.sslCert        (real API, cached ssl_cert field from backend)
   * No mock fallback — undefined when not available.
   */
  const sslCertInfo = computed(() => {
    if (!props.monitor) return null;
    if (!["https", "ssl_certificate"].includes(props.monitor.type)) return null;

    // Priority: latest check sslInfo (most up-to-date)
    const latestCheckWithSsl = [...checks.value]
      .sort((a, b) => b.checkedAt - a.checkedAt)
      .find((c) => c.sslInfo);

    // Priority: 1) checks.sslInfo (from PG), 2) monitor.sslCert, 3) sslTrendDays (ClickHouse)
    const raw = latestCheckWithSsl?.sslInfo ?? props.monitor.sslCert;
    // If no raw ssl data from checks/monitor, synthesize from ClickHouse SSL trend
    if (!raw) {
      if (sslTrendDays.value === null) return null;
      const synthDays = sslTrendDays.value;
      const warningDays = props.monitor.sslExpiryWarningDays ?? 14;
      const expiryColor = synthDays > 30 ? "#22c55e" : synthDays > warningDays ? "#f59e0b" : "#ef4444";
      const tagType: "success" | "warning" | "error" = synthDays > 30 ? "success" : synthDays > warningDays ? "warning" : "error";
      const label = synthDays > 30 ? t("monitoring.uptime.ssl.status.valid") : synthDays > warningDays ? t("monitoring.uptime.ssl.status.expiringSoon") : t("monitoring.uptime.ssl.status.critical");
      return {
        label,
        tagType,
        icon: synthDays > 30 ? "carbon:security" : synthDays > warningDays ? "carbon:warning" : "carbon:warning-filled",
        expiryColor,
        daysUntilExpiry: synthDays,
        warningDays,
        validFrom: undefined,
        validTo: undefined,
        issuer: undefined,
        subject: undefined,
        protocol: undefined,
        cipher: undefined,
      };
    }

    const days = raw.daysUntilExpiry;
    const warningDays = props.monitor.sslExpiryWarningDays ?? 14;

    const expiryColor = !raw.valid
      ? "#ef4444"
      : days === undefined
        ? "#9ca3af"
        : days > 30
          ? "#22c55e"
          : days > warningDays
            ? "#f59e0b"
            : "#ef4444";

    const tagType: "success" | "warning" | "error" | "default" = !raw.valid
      ? "error"
      : days === undefined
        ? "default"
        : days > 30
          ? "success"
          : days > warningDays
            ? "warning"
            : "error";

    const label = !raw.valid
      ? t("monitoring.uptime.ssl.status.invalid")
      : days === undefined
        ? t("monitoring.uptime.ssl.status.valid")
        : days > 30
          ? t("monitoring.uptime.ssl.status.valid")
          : days > warningDays
            ? t("monitoring.uptime.ssl.status.expiringSoon")
            : t("monitoring.uptime.ssl.status.critical");

    const icon = !raw.valid
      ? "carbon:certificate"
      : days === undefined || days > 30
        ? "carbon:security"
        : days > warningDays
          ? "carbon:warning"
          : "carbon:warning-filled";

    return {
      label,
      tagType,
      icon,
      expiryColor,
      daysUntilExpiry: days,
      warningDays,
      validFrom: raw.validFrom ? raw.validFrom : undefined,
      validTo: raw.validTo ? raw.validTo : undefined,
      issuer: raw.issuer,
      subject: raw.subject,
      protocol: (raw as any).protocol as string | undefined,
      cipher: (raw as any).cipher as string | undefined,
    };
  });

  // ==================== FETCH ====================
  async function fetchMonitorDetails() {
    if (!props.monitor) return;
    loading.value = true;
    try {
      const isSslMonitor =
        props.monitor.type === "https" || props.monitor.type === "ssl_certificate";
      const [checksResult, statsResult, dailyResult, hourlyResult, sslTrendResult] =
        await Promise.all([
          uptimeApi.getMonitorChecks(props.monitor.id, { limit: config.limitDataMax }),
          uptimeApi.getMonitorStats(props.monitor.id),
          uptimeApi.getDailyStats(props.monitor.id, 100).catch(() => [] as DailyUptimeStat[]),
          uptimeApi.getHourlyStats(props.monitor.id, 2160).catch(() => [] as HourlyUptimeStat[]), // 90 days
          isSslMonitor ? uptimeApi.getSSLTrend(props.monitor.id, 168).catch(() => []) : Promise.resolve([]),
        ]);
      checks.value = checksResult;
      stats.value = statsResult;
      dailyStats.value = dailyResult;
      hourlyStats.value = hourlyResult;
      // Use the latest (most recent) SSL days point as fallback
      if (sslTrendResult.length > 0) {
        const latest = sslTrendResult[sslTrendResult.length - 1];
        sslTrendDays.value = latest.minSslDays >= 0 ? latest.minSslDays : null;
      } else {
        sslTrendDays.value = null;
      }
    } catch (error) {
      console.error("Failed to fetch monitor details:", error);
    } finally {
      loading.value = false;
    }
  }

  // ==================== WATCH ====================
  watch(
    () => props.monitor,
    (newMonitor) => {
      if (newMonitor) {
        fetchMonitorDetails();
      } else {
        checks.value = [];
        stats.value = null;
        dailyStats.value = [];
        hourlyStats.value = [];
        sslTrendDays.value = null;
      }
    },
    { immediate: true },
  );

  // Auto-refresh timer driven by the global refresh interval — only polls while the
  // drawer is open with a selected monitor. Monitor detail fetches are not time-range
  // scoped, so there is no global-time-range watcher here.
  let refreshTimer: ReturnType<typeof setInterval> | null = null;
  function startRefreshTimer() {
    if (refreshTimer) clearInterval(refreshTimer);
    if (appStore.refreshInterval > 0) {
      refreshTimer = setInterval(() => {
        if (props.show && props.monitor) fetchMonitorDetails();
      }, appStore.refreshInterval);
    }
  }
  onMounted(() => startRefreshTimer());
  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer);
  });
  watch(() => appStore.refreshInterval, () => startRefreshTimer());

  return {
    // data
    loading,
    checks,
    stats,
    // computed
    monitorStatus,
    typeInfo,
    keyValueItems,
    urlInfo,
    uptimeData,
    checkHistoryBars,
    checkHistoryBadges,
    responseTimeSeries,
    sslCertInfo,
    monitorEvents,
    alertHistory,
    monitorChannels,
    // helpers
    formatTimestamp,
    formatInterval,
    formatRelativeTime,
    getAlertTypeColor,
    getAlertSeverityColor,
    getChannelColor,
    getChannelIcon,
  };
}

export type UseMonitorDetailReturn = ReturnType<typeof useMonitorDetail>;
export type MonitorStatusStyle = { color: string; bg: string; borderColor: string };
export type { Ref };
