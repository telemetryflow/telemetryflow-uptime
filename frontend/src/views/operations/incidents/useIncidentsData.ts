// useIncidentsData — owns ALL state, fetching, timers and handlers for the
// Operations → Incidents page. An incident is a firing/active alert instance.
// The view + section components stay presentational.
import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useAppStore } from "@/store";
import { alertingApi } from "@/api/alerting";
import type { StatPanelConfig } from "@/utils/stat-panel";
import { severityColor } from "@/utils/severity";
import type { Alert, AlertSeverity, AlertStatus } from "@/types";

/** Human duration between the incident start and its end (or now). */
export function formatIncidentDuration(a: Alert): string {
  const end = a.endsAt || Date.now();
  const seconds = Math.max(0, Math.floor((end - a.startsAt) / 1000));
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

/** Best-effort human label for the resource that produced the incident. */
export function incidentSource(a: Alert): string {
  const l = a.labels || {};
  return l.service || l.instance || l.job || l.monitor || "unknown";
}

export function useIncidentsData() {
  const appStore = useAppStore();
  const { t } = useI18n();

  const incidents = ref<Alert[]>([]);
  const loading = ref(false);
  const selectedIncident = ref<Alert | null>(null);
  const searchQuery = ref("");
  // Multi-select categorical filters (empty array = all).
  const severityFilter = ref<AlertSeverity[]>([]);
  const statusFilter = ref<AlertStatus[]>([]);

  // Acknowledged is annotation-driven (matches views/alerts/useAlertsData.ts) —
  // robust across mock + real. In real mode listInstancesAsAlerts maps an
  // acknowledged instance to status "firing" (only firing/resolved), so a status
  // check alone counts 0 live; the annotation is the reliable signal. Mock rows
  // additionally carry status "pending" (the api AlertStatus acknowledged value).
  const isAcknowledged = (a: Alert) =>
    a.annotations?.acknowledged === "true" || a.status === "pending";

  const HOUR_MS = 3600_000;
  const SEVERITIES: AlertSeverity[] = ["critical", "warning", "info"];

  /**
   * severityTrend — incidents-over-time bucketed by hour, split by severity.
   * Derived from each incident's real start timestamp (startsAt). Never random.
   */
  const filteredIncidents = computed(() => {
    let list = incidents.value;
    if (severityFilter.value.length)
      list = list.filter((a) => severityFilter.value.includes(a.severity));
    if (statusFilter.value.length)
      list = list.filter((a) => statusFilter.value.includes(a.status));
    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (a) =>
          a.ruleName.toLowerCase().includes(q) ||
          a.severity.toLowerCase().includes(q) ||
          a.status.toLowerCase().includes(q) ||
          incidentSource(a).toLowerCase().includes(q),
      );
    }
    return list;
  });
  const severityTrend = computed<Record<AlertSeverity, [number, number][]>>(() => {
    // Continuous 24-hour axis: EVERY hourly bucket exists (zero-filled), so
    // the chart always spans the full window. Sparse bucketing (only hours
    // with data) left the series outside the chart's pinned global time-range
    // window → all points clipped → blank chart.
    const nowHour = Math.floor(Date.now() / HOUR_MS) * HOUR_MS;
    const base = nowHour - 23 * HOUR_MS;
    const buckets: Record<AlertSeverity, Map<number, number>> = {
      critical: new Map(),
      warning: new Map(),
      info: new Map(),
    };
    for (const a of filteredIncidents.value) {
      const sev = SEVERITIES.includes(a.severity) ? a.severity : "info";
      const hour = Math.floor(a.startsAt / HOUR_MS) * HOUR_MS;
      buckets[sev].set(hour, (buckets[sev].get(hour) ?? 0) + 1);
    }
    const out = {} as Record<AlertSeverity, [number, number][]>;
    for (const sev of SEVERITIES) {
      out[sev] = Array.from({ length: 24 }, (_, i) => {
        const ts = base + i * HOUR_MS;
        return [ts, buckets[sev].get(ts) ?? 0] as [number, number];
      });
    }
    return out;
  });

  /** statusBreakdown — counts by lifecycle status, reusing the stat computeds. */
  const statusBreakdown = computed<Array<{ name: string; value: number; color: string }>>(() => [
    { name: t("operations.incidents.stats.firing"), value: firingCount.value, color: "#ef4444" },
    { name: t("operations.incidents.stats.acknowledged"), value: acknowledgedCount.value, color: "#f59e0b" },
    { name: t("operations.incidents.stats.resolved"), value: resolvedCount.value, color: "#22c55e" },
  ]);

  const totalCount = computed(() => filteredIncidents.value.length);
  const firingCount = computed(
    () => filteredIncidents.value.filter((a) => a.status === "firing" && !isAcknowledged(a)).length,
  );
  const acknowledgedCount = computed(
    () => filteredIncidents.value.filter((a) => isAcknowledged(a) && a.status !== "resolved").length,
  );
  const resolvedCount = computed(() => filteredIncidents.value.filter((a) => a.status === "resolved").length);

  const statCards = computed<StatPanelConfig[]>(() => [
    { title: t("operations.incidents.stats.total"), value: totalCount.value, icon: "carbon:warning-alt", accent: "primary", color: "primary", valueColor: "#6366f1", format: "number" },
    { title: t("operations.incidents.stats.firing"), value: firingCount.value, icon: "carbon:fire", accent: "error", color: "error", valueColor: "#ef4444", format: "number" },
    { title: t("operations.incidents.stats.acknowledged"), value: acknowledgedCount.value, icon: "carbon:user-avatar", accent: "warning", color: "warning", valueColor: "#f59e0b", format: "number" },
    { title: t("operations.incidents.stats.resolved"), value: resolvedCount.value, icon: "carbon:checkmark-outline", accent: "success", color: "success", valueColor: "#22c55e", format: "number" },
  ]);


  const severityColorFn = (s: AlertSeverity) => severityColor(s);

  function selectIncident(a: Alert) {
    selectedIncident.value = a;
  }

  /** Acknowledge — optimistic local flip, then persist to backend. */
  async function acknowledge(id: string) {
    incidents.value = incidents.value.map((a) =>
      a.id === id && a.status !== "resolved"
        ? { ...a, status: "pending" as AlertStatus, updatedAt: Date.now(), annotations: { ...a.annotations, acknowledged: "true", acknowledgedAt: new Date().toISOString() } }
        : a,
    );
    if (selectedIncident.value?.id === id) {
      selectedIncident.value = incidents.value.find((a) => a.id === id) || null;
    }
    const ok = await alertingApi.acknowledgeIncident(id);
    if (!ok) void refresh(); // roll back to server truth on failure
  }

  /** Resolve — optimistic local flip, then persist to backend. */
  async function resolve(id: string) {
    const now = Date.now();
    incidents.value = incidents.value.map((a) =>
      a.id === id && a.status !== "resolved"
        ? { ...a, status: "resolved" as AlertStatus, endsAt: now, updatedAt: now, annotations: { ...a.annotations, resolvedAt: new Date(now).toISOString() } }
        : a,
    );
    if (selectedIncident.value?.id === id) {
      selectedIncident.value = incidents.value.find((a) => a.id === id) || null;
    }
    const ok = await alertingApi.resolveIncident(id);
    if (!ok) void refresh();
  }

  /** Silence an incident until the given time (with reason) — persists to backend. */
  async function silence(id: string, until: Date, reason?: string) {
    const ok = await alertingApi.silenceIncident(id, until, reason);
    if (ok) {
      incidents.value = incidents.value.map((a) =>
        a.id === id && a.status !== "resolved"
          ? { ...a, updatedAt: Date.now(), annotations: { ...a.annotations, silenced: "true", silencedUntil: until.toISOString(), ...(reason ? { silencedReason: reason } : {}) } }
          : a,
      );
      if (selectedIncident.value?.id === id) {
        selectedIncident.value = incidents.value.find((a) => a.id === id) || null;
      }
    }
    return ok;
  }

  async function refresh() {
    loading.value = true;
    try {
      const items = await alertingApi.listIncidents();
      incidents.value = items;
    } catch (e) {
      console.error("[useIncidentsData] refresh:", e);
    } finally {
      loading.value = false;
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
    await refresh();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.refreshInterval, () => startTimer());

  return {
    // state
    incidents,
    loading,
    selectedIncident,
    searchQuery,
    severityFilter,
    statusFilter,
    // data
    filteredIncidents,
    statCards,
    severityTrend,
    statusBreakdown,
    totalCount,
    firingCount,
    acknowledgedCount,
    resolvedCount,
    // helpers
    severityColor: severityColorFn,
    // actions
    selectIncident,
    acknowledge,
    resolve,
    silence,
    refresh,
  };
}
