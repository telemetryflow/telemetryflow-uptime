// useEventsData — owns ALL state, fetching, timers and handlers for the
// Operations → Events page. The event feed is DERIVED from alert instances:
// each incident emits lifecycle events (triggered / acknowledged / resolved /
// silenced) from its timestamps. Newest-first.
import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useAppStore } from "@/store";
import { alertingApi } from "@/api/alerting";
import type { StatPanelConfig } from "@/utils/stat-panel";
import type { Alert, AlertSeverity } from "@/types";

export type EventType = "triggered" | "acknowledged" | "resolved" | "silenced";

export interface AlertEvent {
  id: string;
  alertId: string;
  alertName: string;
  time: number;
  type: EventType;
  severity: AlertSeverity;
  actor: string;
  message: string;
}

function sourceOf(a: Alert): string {
  const l = a.labels || {};
  // 'source' is the scheduler's default context label; fall back through the
  // richer labels, then the rule name — "unknown" hid which log pattern or
  // rule actually fired (live rules often carry empty labels).
  return (
    l.service ||
    l.instance ||
    l.job ||
    l.monitor ||
    l.source ||
    a.impactedResources?.[0] ||
    a.ruleName ||
    "unknown"
  );
}

/** Explode a single alert instance into its lifecycle events. */
function deriveEvents(a: Alert, t: (k: string, p?: Record<string, unknown>) => string): AlertEvent[] {
  const out: AlertEvent[] = [];
  const src = sourceOf(a);
  out.push({
    id: `${a.id}:triggered`,
    alertId: a.id,
    alertName: a.ruleName,
    time: a.startsAt,
    type: "triggered",
    severity: a.severity,
    actor: t("operations.events.actor.system"),
    message: t("operations.events.msg.triggered", { source: src, value: a.value.toFixed(2) }),
  });
  const ackAt = a.annotations?.acknowledgedAt;
  if (ackAt) {
    out.push({
      id: `${a.id}:acknowledged`,
      alertId: a.id,
      alertName: a.ruleName,
      time: new Date(ackAt).getTime(),
      type: "acknowledged",
      severity: a.severity,
      actor: a.annotations?.acknowledgedBy || t("operations.events.actor.operator"),
      message: t("operations.events.msg.acknowledged", { source: src }),
    });
  }
  const silencedAt = a.annotations?.silencedAt || a.annotations?.silencedUntil;
  if (silencedAt) {
    out.push({
      id: `${a.id}:silenced`,
      alertId: a.id,
      alertName: a.ruleName,
      time: new Date(silencedAt).getTime(),
      type: "silenced",
      severity: a.severity,
      actor: a.annotations?.silencedBy || t("operations.events.actor.operator"),
      message: t("operations.events.msg.silenced", { source: src }),
    });
  }
  const resolvedAt = a.endsAt || (a.annotations?.resolvedAt ? new Date(a.annotations.resolvedAt).getTime() : undefined);
  if (resolvedAt) {
    out.push({
      id: `${a.id}:resolved`,
      alertId: a.id,
      alertName: a.ruleName,
      time: resolvedAt,
      type: "resolved",
      severity: a.severity,
      actor: a.annotations?.resolvedBy || t("operations.events.actor.system"),
      message: t("operations.events.msg.resolved", { source: src }),
    });
  }
  return out;
}

export function useEventsData() {
  const appStore = useAppStore();
  const { t } = useI18n();

  const incidents = ref<Alert[]>([]);
  const loading = ref(false);
  const searchQuery = ref("");
  // Multi-select categorical filters (empty array = all).
  const typeFilter = ref<EventType[]>([]);
  const severityFilter = ref<AlertSeverity[]>([]);

  const events = computed<AlertEvent[]>(() => {
    const all: AlertEvent[] = [];
    for (const a of incidents.value) all.push(...deriveEvents(a, t));
    return all.sort((x, y) => y.time - x.time);
  });

  const HOUR_MS = 3600_000;
  const EVENT_TYPES: EventType[] = ["triggered", "acknowledged", "silenced", "resolved"];
  const TYPE_COLOR: Record<EventType, string> = {
    triggered: "#ef4444",
    acknowledged: "#f59e0b",
    silenced: "#8b5cf6",
    resolved: "#22c55e",
  };

  /**
   * typeTrend — the derived event feed bucketed by hour and event type.
   * Built from each event's real timestamp; feeds the trend chart.
   */
  /** typeBreakdown — event counts per lifecycle type. */
  const typeBreakdown = computed<Array<{ name: string; value: number; color: string }>>(() =>
    EVENT_TYPES.map((type) => ({
      name: t(`operations.events.type.${type}`),
      value: events.value.filter((e) => e.type === type).length,
      color: TYPE_COLOR[type],
    })),
  );

  const filteredEvents = computed(() => {
    let list = events.value;
    if (typeFilter.value.length) list = list.filter((e) => typeFilter.value.includes(e.type));
    if (severityFilter.value.length)
      list = list.filter((e) => severityFilter.value.includes(e.severity));
    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (e) =>
          e.alertName.toLowerCase().includes(q) ||
          e.type.toLowerCase().includes(q) ||
          e.severity.toLowerCase().includes(q) ||
          e.actor.toLowerCase().includes(q) ||
          e.message.toLowerCase().includes(q),
      );
    }
    return list;
  });

  const typeTrend = computed<Record<EventType, [number, number][]>>(() => {
    const buckets: Record<EventType, Map<number, number>> = {
      triggered: new Map(),
      acknowledged: new Map(),
      silenced: new Map(),
      resolved: new Map(),
    };
    for (const e of filteredEvents.value) {
      const hour = Math.floor(e.time / HOUR_MS) * HOUR_MS;
      buckets[e.type].set(hour, (buckets[e.type].get(hour) ?? 0) + 1);
    }
    // Continuous 24-hour axis (zero-filled buckets): sparse bucketing left
    // the series outside the chart's pinned global time-range window → all
    // points clipped → blank chart.
    const nowHour = Math.floor(Date.now() / HOUR_MS) * HOUR_MS;
    const base = nowHour - 23 * HOUR_MS;
    const out = {} as Record<EventType, [number, number][]>;
    for (const type of EVENT_TYPES) {
      out[type] = Array.from({ length: 24 }, (_, i) => {
        const ts = base + i * HOUR_MS;
        return [ts, buckets[type].get(ts) ?? 0] as [number, number];
      });
    }
    return out;
  });

  const totalCount = computed(() => filteredEvents.value.length);
  const triggeredCount = computed(() => filteredEvents.value.filter((e) => e.type === "triggered").length);
  const acknowledgedCount = computed(() => filteredEvents.value.filter((e) => e.type === "acknowledged").length);
  const resolvedCount = computed(() => filteredEvents.value.filter((e) => e.type === "resolved").length);

  const statCards = computed<StatPanelConfig[]>(() => [
    { title: t("operations.events.stats.total"), value: totalCount.value, icon: "carbon:list", accent: "primary", color: "primary", valueColor: "#6366f1", format: "number" },
    { title: t("operations.events.stats.triggered"), value: triggeredCount.value, icon: "carbon:fire", accent: "error", color: "error", valueColor: "#ef4444", format: "number" },
    { title: t("operations.events.stats.acknowledged"), value: acknowledgedCount.value, icon: "carbon:user-avatar", accent: "warning", color: "warning", valueColor: "#f59e0b", format: "number" },
    { title: t("operations.events.stats.resolved"), value: resolvedCount.value, icon: "carbon:checkmark-outline", accent: "success", color: "success", valueColor: "#22c55e", format: "number" },
  ]);


  async function refresh() {
    loading.value = true;
    try {
      incidents.value = await alertingApi.listIncidents();
    } catch (e) {
      console.error("[useEventsData] refresh:", e);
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
    loading,
    searchQuery,
    typeFilter,
    severityFilter,
    events,
    filteredEvents,
    statCards,
    typeTrend,
    typeBreakdown,
    totalCount,
    triggeredCount,
    acknowledgedCount,
    resolvedCount,
    refresh,
  };
}
