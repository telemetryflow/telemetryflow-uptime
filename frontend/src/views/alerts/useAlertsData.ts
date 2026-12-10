// useAlertsData — owns ALL state, fetching, timers and handlers for the
// Alerts (firing alerts) page. The view + section components stay presentational.
import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useAppStore, useAlertsStore } from "@/store";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import type { Alert, AlertSeverity } from "@/types";

const SEVERITY_HEX: Record<AlertSeverity, string> = {
  critical: "#ef4444",
  warning: "#f59e0b",
  info: "#3b82f6",
};

/** Status facets available in the Alerts list filter (multi-select). */
export type AlertStatusFilter = "firing" | "resolved" | "silenced" | "acknowledged";

/** Render Prometheus-style templates ({{ $labels.x }} / {{ $value }}). */
export function renderAlertTemplate(template: string, alert: Alert): string {
  if (!template) return template;
  return template
    .replace(/\{\{\s*\$labels\.(\w+)\s*\}\}/g, (_, key) => {
      if (alert.labels?.[key] !== undefined) return alert.labels[key];
      if (key === "monitor" && alert.labels?.monitor_id) return alert.labels.monitor_id;
      return "";
    })
    .replace(/\{\{\s*\$value\s*\|\s*printf\s+"[^"]*"\s*\}\}/g, () => alert.value?.toFixed(2) ?? String(alert.value ?? ""))
    .replace(/\{\{\s*\$value\s*\}\}/g, () => alert.value?.toFixed(2) ?? String(alert.value ?? ""));
}

export function formatAlertDuration(alert: Alert): string {
  const end = alert.endsAt || Date.now();
  const seconds = Math.floor((end - alert.startsAt) / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

/** Best-effort human label for the resource that produced the alert. */
export function alertSource(alert: Alert): string {
  const l = alert.labels || {};
  // Label chain first; fall back to the rule name (live instances often have
  // empty labels — "unknown" made Noisiest Sources read like a bug).
  return (
    l.service ||
    l.monitor ||
    l.monitor_id ||
    l.instance ||
    l.job ||
    (alert.impactedResources?.length ? alert.impactedResources[0] : "") ||
    alert.ruleName ||
    "unknown"
  );
}

export function useAlertsData() {
  const store = useAlertsStore();
  const appStore = useAppStore();
  const { t } = useI18n();

  const selectedAlert = ref<Alert | null>(null);
  const drawerOpen = ref(false);
  const searchQuery = ref("");
  // Multi-select categorical filters (empty array = no filter / all).
  const severityFilter = ref<AlertSeverity[]>([]);
  const statusFilter = ref<AlertStatusFilter[]>([]);

  const alerts = computed(() => store.alerts);
  const firing = computed(() => store.alertsByStatus.firing);

  const isAcknowledged = (a: Alert) => a.annotations?.acknowledged === "true";
  const isSilenced = (a: Alert) => a.annotations?.silenced === "true";

  const matchesStatus = (a: Alert, s: AlertStatusFilter): boolean => {
    switch (s) {
      case "firing":
        return a.status === "firing";
      case "resolved":
        return a.status === "resolved";
      case "silenced":
        return isSilenced(a);
      case "acknowledged":
        return isAcknowledged(a);
      default:
        return false;
    }
  };

  const filteredAlerts = computed(() => {
    let list = alerts.value;
    if (severityFilter.value.length)
      list = list.filter((a) => severityFilter.value.includes(a.severity));
    if (statusFilter.value.length)
      list = list.filter((a) => statusFilter.value.some((s) => matchesStatus(a, s)));
    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (a) =>
          a.ruleName.toLowerCase().includes(q) ||
          a.severity.toLowerCase().includes(q) ||
          a.status.toLowerCase().includes(q) ||
          alertSource(a).toLowerCase().includes(q),
      );
    }
    return list;
  });
  const criticalCount = computed(() => filteredAlerts.value.filter((a) => a.severity === "critical" && a.status === "firing").length);
  const warningCount = computed(() => filteredAlerts.value.filter((a) => a.severity === "warning" && a.status === "firing").length);
  const infoCount = computed(() => filteredAlerts.value.filter((a) => a.severity === "info" && a.status === "firing").length);
  const resolvedCount = computed(() => filteredAlerts.value.filter((a) => a.status === "resolved").length);
  const acknowledgedCount = computed(() => filteredAlerts.value.filter(isAcknowledged).length);
  const silencedCount = computed(() => filteredAlerts.value.filter(isSilenced).length);
  // Aggregate totals — complete the 8-card stat row (CLAUDE.md: exactly 4 or 8).
  const totalFiringCount = computed(() => filteredAlerts.value.filter((a) => a.status === "firing").length);
  const totalAlertsCount = computed(() => filteredAlerts.value.length);

  const statCards = useStatPanelsFromRegistry(
    [
      "ALR20001",
      "ALR20002",
      "ALR20003",
      "ALR20004",
      "ALR20005",
      "ALR20006",
      "ALR20007",
      "ALR20008",
    ],
    {
      ALR20001: criticalCount,
      ALR20002: warningCount,
      ALR20003: infoCount,
      ALR20004: resolvedCount,
      ALR20005: acknowledgedCount,
      ALR20006: silencedCount,
      ALR20007: totalFiringCount,
      ALR20008: totalAlertsCount,
    },
    undefined,
    { sizeOverride: "default" },
  );

  // Noisiest sources — ranked by firing-alert count.
  const topSources = computed(() => {
    const counts = new Map<string, number>();
    for (const a of filteredAlerts.value.filter((x) => x.status === "firing")) {
      const key = alertSource(a);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
    const max = ranked.length ? ranked[0][1] : 1;
    return ranked.map(([label, value]) => ({
      label,
      value,
      displayValue: t("alerts.sources.firingCount", { n: value }),
      percent: max > 0 ? (value / max) * 100 : 0,
      color: "#ef4444",
    }));
  });


  const severityColor = (s: AlertSeverity) => SEVERITY_HEX[s];

  // Trend: alert firings bucketed per hour over the last 24h, by severity. The
  // window MUST match fetchBackendAlerts' default (24h) so the buckets line up
  // with the fetched data. Every alert whose startsAt falls inside the window
  // is counted in the hour it fired — including resolved ones, since they did
  // fire at their startsAt (the series is "alerts fired per hour").
  const TREND_WINDOW_HOURS = 24;
  const trendSeries = computed(() => {
    const now = Date.now();
    const hourMs = 3_600_000;
    const buckets = TREND_WINDOW_HOURS;
    const base = now - (buckets - 1) * hourMs;
    const mk = () => Array.from({ length: buckets }, (_, i) => [base + i * hourMs, 0] as [number, number]);
    const series: Record<AlertSeverity, [number, number][]> = { critical: mk(), warning: mk(), info: mk() };
    for (const a of alerts.value) {
      const idx = Math.floor((a.startsAt - base) / hourMs);
      if (idx >= 0 && idx < buckets) series[a.severity][idx][1] += 1;
    }
    return series;
  });

  function selectAlert(alert: Alert) {
    selectedAlert.value = alert;
    store.selectAlert(alert);
    drawerOpen.value = true;
  }

  function acknowledge(id: string) {
    store.acknowledgeAlert(id);
  }
  function silence(id: string) {
    store.silenceAlert(id);
  }
  function resolve(id: string) {
    store.resolveAlert(id);
  }

  async function refresh() {
    try {
      await store.fetchBackendAlerts();
    } catch (e) {
      if (import.meta.env.DEV) console.error("[useAlertsData] refresh:", e);
    }
  }

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void refresh(), appStore.refreshInterval);
    }
  }

  onMounted(async () => {
    try {
      await store.fetchBackendAlerts();
      await store.fetchRules();
      await store.fetchChannels();
    } catch (e) {
      if (import.meta.env.DEV) console.error("[useAlertsData] mount:", e);
    }
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.globalTimeRange, () => void refresh(), { deep: true });
  watch(() => appStore.refreshInterval, () => startTimer());

  return {
    // state
    selectedAlert,
    drawerOpen,
    searchQuery,
    severityFilter,
    statusFilter,
    // data
    alerts,
    firing,
    filteredAlerts,
    statCards,
    topSources,
    trendSeries,
    criticalCount,
    warningCount,
    infoCount,
    acknowledgedCount,
    silencedCount,
    resolvedCount,
    // helpers
    severityColor,
    isAcknowledged,
    isSilenced,
    // actions
    selectAlert,
    acknowledge,
    silence,
    resolve,
    refresh,
  };
}
