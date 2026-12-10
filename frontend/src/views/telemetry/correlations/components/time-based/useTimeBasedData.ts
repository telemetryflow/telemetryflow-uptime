import { h, ref, computed, reactive, onMounted, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { TfoIcon, TfoDataTable, timeCell } from "@/platform";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import TfoTableHeaderCell from "@/platform/components/tables/TfoTableHeaderCell.vue";
import { NPagination, NTag } from "naive-ui";
import type { EChartsOption } from "echarts";
import {
  useLogsStore,
  useTracesStore,
  useExemplarsStore,
  useAppStore,
} from "@/store";
import { formatDuration } from "@/utils/format";
import { withSortableColumns } from "@/utils";
import { useTelemetryGraph } from "@/composables/useTelemetryGraph";
import type { TraceSummary, LogRecord } from "@/types";

export function useTimeBasedData() {
  const { t } = useI18n();
  const router = useRouter();
  const appStore = useAppStore();
  const logsStore = useLogsStore();
  const tracesStore = useTracesStore();
  const exemplarsStore = useExemplarsStore();

  const { series: requestRateSeries, refresh: refreshRequestRate } = useTelemetryGraph({
    signal: "traces",
    queryType: "series",
    aggregation: "count",
  });

  const { series: rawErrorRateSeries, refresh: refreshErrorRate } = useTelemetryGraph({
    signal: "traces",
    queryType: "series",
    aggregation: "count",
    filters: { statusCode: "ERROR" },
  });

  const errorRateSeries = computed(() => {
    if (rawErrorRateSeries.value.length > 0) return rawErrorRateSeries.value;
    if (requestRateSeries.value.length > 0) {
      const timestamps = requestRateSeries.value[0].data.map((d) => d[0]);
      return [{
        name: t("telemetry.correlations.errorRate"),
        data: timestamps.map((ts) => [ts, 0] as [number, number]),
        color: "#ef4444",
      }];
    }
    return [];
  });

  const { series: latencySeries, refresh: refreshLatency } = useTelemetryGraph({
    signal: "traces",
    queryType: "latency",
  });

  let refreshTimer: ReturnType<typeof setInterval> | null = null;

  function startTimer() {
    if (refreshTimer) clearInterval(refreshTimer);
    if (appStore.refreshInterval > 0) {
      refreshTimer = setInterval(() => {
        refreshRequestRate();
        refreshErrorRate();
        refreshLatency();
      }, appStore.refreshInterval);
    }
  }

  onMounted(() => startTimer());
  onUnmounted(() => { if (refreshTimer) clearInterval(refreshTimer); });
  watch(() => appStore.refreshInterval, () => startTimer());

  // ── Correlated Events ──
  const expandedSignals = ref<Set<string>>(new Set(["traces"]));
  function toggleSignal(signal: string) {
    if (expandedSignals.value.has(signal)) {
      expandedSignals.value.delete(signal);
    } else {
      expandedSignals.value.add(signal);
    }
    expandedSignals.value = new Set(expandedSignals.value);
  }

  const totalEvents = computed(
    () =>
      tracesStore.traces.length +
      logsStore.logs.length +
      exemplarsStore.exemplars.length,
  );

  const eventsLoading = computed(
    () => logsStore.loading || tracesStore.loading || exemplarsStore.loading,
  );

  // ── Trace Groups ──
  interface TraceGroup {
    key: string;
    rootService: string;
    rootOperation: string;
    count: number;
    avgDuration: number;
    minDuration: number;
    maxDuration: number;
    totalErrors: number;
    avgSpanCount: number;
    latestTime: number;
    traces: TraceSummary[];
  }

  const groupedTraces = computed((): TraceGroup[] => {
    const groups = new Map<string, TraceGroup>();
    for (const trace of tracesStore.traces) {
      const key = `${trace.rootService}::${trace.rootOperation}`;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          rootService: trace.rootService,
          rootOperation: trace.rootOperation,
          count: 0,
          avgDuration: 0,
          minDuration: Infinity,
          maxDuration: 0,
          totalErrors: 0,
          avgSpanCount: 0,
          latestTime: 0,
          traces: [],
        });
      }
      const g = groups.get(key)!;
      g.count++;
      g.traces.push(trace);
      g.totalErrors += trace.errorCount;
      g.minDuration = Math.min(g.minDuration, trace.duration);
      g.maxDuration = Math.max(g.maxDuration, trace.duration);
      g.latestTime = Math.max(g.latestTime, trace.startTime);
    }
    for (const g of groups.values()) {
      g.avgDuration = g.traces.reduce((s, t) => s + t.duration, 0) / g.count;
      g.avgSpanCount = Math.round(
        g.traces.reduce((s, t) => s + t.spanCount, 0) / g.count,
      );
    }
    return [...groups.values()].sort((a, b) => b.latestTime - a.latestTime);
  });

  const correlatedViewMode = ref<"grouping" | "snapshot">("grouping");

  // ── Snapshot ──
  interface CorrelatedEventRow {
    id: string;
    timestamp: number;
    signalType: "trace" | "log" | "exemplar";
    description: string;
    service: string;
    duration?: number;
    errorCount?: number;
    traceId?: string;
    severityText?: string;
    metricValue?: number;
  }

  const correlatedEventsBySnapshot = computed((): CorrelatedEventRow[] => {
    const rows: CorrelatedEventRow[] = [];
    for (const t of tracesStore.traces) {
      rows.push({
        id: t.traceId,
        timestamp: t.startTime,
        signalType: "trace",
        description: t.rootOperation,
        service: t.rootService,
        duration: t.duration,
        errorCount: t.errorCount,
        traceId: t.traceId,
      });
    }
    for (const l of logsStore.logs) {
      rows.push({
        id: l.id,
        timestamp: new Date(l.timestamp).getTime(),
        signalType: "log",
        description: l.body,
        service: l.resource?.["service.name"] ?? "—",
        severityText: l.severityText,
        traceId: l.traceId ?? undefined,
      });
    }
    for (const e of exemplarsStore.exemplars) {
      rows.push({
        id: e.id,
        timestamp: new Date(e.timestamp).getTime(),
        signalType: "exemplar",
        description: e.metricName,
        service: e.serviceName ?? "—",
        traceId: e.traceId ?? undefined,
        metricValue: e.value,
      });
    }
    return rows.sort((a, b) => b.timestamp - a.timestamp);
  });

  const signalTypeBadge: Record<
    CorrelatedEventRow["signalType"],
    { type: "primary" | "success" | "warning"; labelKey: string; icon: string }
  > = {
    trace: { type: "primary", labelKey: "telemetry.correlations.trace", icon: "flow" },
    log: { type: "success", labelKey: "telemetry.correlations.log", icon: "document" },
    exemplar: { type: "warning", labelKey: "telemetry.correlations.exemplar", icon: "link" },
  };

  const SEVERITY_ORDER: Record<string, number> = {
    error: 4, warn: 3, warning: 3, info: 2, debug: 1,
  };

  // ── Log detail drawer ──
  const selectedLog = ref<LogRecord | null>(null);
  const showLogDrawer = ref(false);

  function handleLogClick(log: LogRecord) {
    selectedLog.value = log;
    showLogDrawer.value = true;
  }

  const snapshotColumns = computed(() => withSortableColumns<CorrelatedEventRow>([
    {
      title: t("telemetry.correlations.timestamp"),
      key: "timestamp",
      width: 180,
      defaultSortOrder: "descend" as const,
      sorter: (a, b) => a.timestamp - b.timestamp,
      render: (row) => timeCell(row.timestamp),
    },
    {
      title: t("telemetry.correlations.type"),
      key: "signalType",
      width: 110,
      align: "center",
      sorter: (a, b) => a.signalType.localeCompare(b.signalType),
      render: (row) => {
        const cfg = signalTypeBadge[row.signalType];
        return h(
          NTag,
          { size: "tiny", type: cfg.type, bordered: false, round: true },
          () =>
            h("span", { style: "display:flex;align-items:center;gap:3px" }, [
              h(TfoIcon, { icon: cfg.icon, width: 11, height: 11 }),
              t(cfg.labelKey),
            ]),
        );
      },
    },
    {
      title: t("telemetry.correlations.description"),
      key: "description",
      ellipsis: { tooltip: true },
      sorter: (a, b) => a.description.localeCompare(b.description),
      render: (row) => h("span", { style: "font-weight:500" }, row.description),
    },
    {
      title: t("telemetry.correlations.service"),
      key: "service",
      width: 200,
      sorter: (a, b) => a.service.localeCompare(b.service),
      render: (row) =>
        h(
          NTag,
          {
            size: "tiny",
            bordered: false,
            style: { backgroundColor: "rgba(59,130,246,0.12)", color: "#3b82f6" },
          },
          () => row.service,
        ),
    },
    {
      title: t("telemetry.correlations.duration"),
      key: "duration",
      width: 120,
      align: "right",
      sorter: (a, b) => (a.duration ?? 0) - (b.duration ?? 0),
      render: (row) =>
        row.duration !== undefined
          ? h(
              "span",
              {
                style: {
                  fontFamily: "'SF Mono', Monaco, monospace",
                  fontWeight: "600",
                  color: row.duration > 500 ? "#f59e0b" : "#22c55e",
                },
              },
              formatDuration(row.duration),
            )
          : h("span", { style: "color:var(--n-text-color-3)" }, "—"),
    },
    {
      title: t("telemetry.correlations.errors"),
      key: "errorCount",
      width: 90,
      align: "center",
      sorter: (a, b) => (a.errorCount ?? -1) - (b.errorCount ?? -1),
      render: (row) =>
        row.errorCount !== undefined
          ? row.errorCount > 0
            ? h(NTag, { size: "tiny", type: "error", round: true, bordered: false }, () =>
                String(row.errorCount),
              )
            : h("span", { style: "color:var(--n-text-color-3)" }, "0")
          : h("span", { style: "color:var(--n-text-color-3)" }, "—"),
    },
    {
      title: t("telemetry.correlations.severity"),
      key: "severityText",
      width: 100,
      align: "center",
      sorter: (a, b) =>
        (SEVERITY_ORDER[a.severityText ?? ""] ?? 0) -
        (SEVERITY_ORDER[b.severityText ?? ""] ?? 0),
      render: (row) => {
        if (!row.severityText) return h("span", { style: "color:var(--n-text-color-3)" }, "—");
        const typeMap: Record<string, "error" | "warning" | "info" | "default"> = {
          error: "error", warn: "warning", info: "info", debug: "default",
        };
        return h(
          NTag,
          { size: "tiny", type: typeMap[row.severityText] ?? "default", bordered: false },
          () => row.severityText,
        );
      },
    },
    {
      title: t("telemetry.correlations.action"),
      key: "actions",
      width: 90,
      align: "center",
      render: (row) => {
        const actions: Array<{ key: string; icon: string; label: string; variant?: "primary" }> = [];
        if (row.signalType === "log") {
          actions.push({ key: "view-log", icon: "magnify", label: t("telemetry.correlations.viewLogDetail") });
        }
        if (row.traceId) {
          actions.push({ key: "view-trace", icon: "flow", label: t("telemetry.correlations.viewTrace"), variant: "primary" });
        }
        if (!actions.length) return h("span", { style: "color:var(--n-text-color-3)" }, "—");
        return h(TfoTableActions, {
          actions,
          onAction: (key: string) => {
            if (key === "view-log") {
              const fullLog = logsStore.logs.find((l) => l.id === row.id) ?? null;
              if (fullLog) handleLogClick(fullLog);
            } else if (key === "view-trace" && row.traceId) {
              router.push(`/traces/${row.traceId}`);
            }
          },
        });
      },
    },
  ]));

  const logColumns = computed(() => withSortableColumns<LogRecord>([
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.timestamp"), caption: t("telemetry.correlations.captionTime") }),
      key: "timestamp",
      width: 180,
      defaultSortOrder: "descend" as const,
      sorter: (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
      render: (row) => timeCell(row.timestamp),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.severity"), caption: t("telemetry.correlations.captionLevel") }),
      key: "severityText",
      width: 110,
      align: "center",
      sorter: (a, b) =>
        (SEVERITY_ORDER[a.severityText ?? ""] ?? 0) -
        (SEVERITY_ORDER[b.severityText ?? ""] ?? 0),
      render: (row) => {
        const typeMap: Record<string, "error" | "warning" | "info" | "default"> = {
          error: "error", warn: "warning", info: "info", debug: "default",
        };
        return h(NTag, {
          size: "tiny",
          type: typeMap[row.severityText] ?? "default",
          bordered: false,
          round: true,
        }, () => row.severityText?.toUpperCase() ?? "-");
      },
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.message"), caption: t("telemetry.correlations.captionLogBody") }),
      key: "body",
      ellipsis: { tooltip: true },
      render: (row) => h("span", row.body || "-"),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.service"), caption: t("telemetry.correlations.captionSource") }),
      key: "serviceName",
      width: 160,
      render: (row) => h(NTag, {
        size: "tiny",
        bordered: false,
        style: { backgroundColor: "rgba(59,130,246,0.12)", color: "#3b82f6" },
      }, () => (row.resource as Record<string, string>)?.["service.name"] ?? "-"),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.action"), caption: t("telemetry.correlations.captionOperations") }),
      key: "actions",
      width: 90,
      align: "center",
      render: (row) => h(TfoTableActions, {
        actions: [
          { key: "view-detail", icon: "magnify", label: t("telemetry.correlations.viewLogDetail") },
          ...(row.traceId ? [{ key: "view-trace", icon: "flow", label: t("telemetry.correlations.viewTrace"), variant: "primary" as const }] : []),
        ],
        onAction: (key: string) => {
          if (key === "view-detail") handleLogClick(row);
          else if (key === "view-trace" && row.traceId) router.push(`/traces/${row.traceId}`);
        },
      }),
    },
  ]));

  const exemplarColumns = computed(() => withSortableColumns<any>([
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.timestamp"), caption: t("telemetry.correlations.captionTime") }),
      key: "timestamp",
      width: 180,
      defaultSortOrder: "descend" as const,
      sorter: (a: any, b: any) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
      render: (row: any) => timeCell(row.timestamp),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.metric"), caption: t("telemetry.correlations.captionName") }),
      key: "metricName",
      width: 220,
      ellipsis: { tooltip: true },
      render: (row: any) => h(NTag, {
        size: "small",
        type: "warning",
        bordered: false,
        round: true,
      }, () => row.metricName),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.value"), caption: t("telemetry.correlations.captionObserved") }),
      key: "value",
      width: 110,
      align: "right",
      sorter: (a: any, b: any) => a.value - b.value,
      render: (row: any) => h("span", {
        style: "font-family:monospace;font-weight:600;color:#f59e0b",
      }, row.value?.toFixed(4) ?? "-"),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.service"), caption: t("telemetry.correlations.captionSource") }),
      key: "serviceName",
      width: 160,
      render: (row: any) => h(NTag, {
        size: "tiny",
        bordered: false,
        style: { backgroundColor: "rgba(59,130,246,0.12)", color: "#3b82f6" },
      }, () => row.serviceName ?? "-"),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.action"), caption: t("telemetry.correlations.captionOperations") }),
      key: "actions",
      width: 80,
      align: "center",
      render: (row: any) => row.traceId
        ? h(TfoTableActions, {
            actions: [{ key: "view-trace", icon: "magnify", label: t("telemetry.correlations.viewTrace") }],
            onAction: () => router.push(`/traces/${row.traceId}`),
          })
        : h("span", { style: "color:var(--n-text-color-3)" }, "—"),
    },
  ]));

  const snapshotPagination = reactive({
    page: 1,
    pageSize: 20,
    pageSizes: [10, 20, 50, 100, 200, 500, 1000, 10000],
    showSizePicker: true,
    showQuickJumper: true,
  });

  const traceExpandedGroups = ref<Set<string>>(new Set());
  function toggleTraceGroup(key: string) {
    if (traceExpandedGroups.value.has(key)) {
      traceExpandedGroups.value.delete(key);
    } else {
      traceExpandedGroups.value.add(key);
    }
    traceExpandedGroups.value = new Set(traceExpandedGroups.value);
  }

  const tracesPage = ref(1);
  const tracesPageSize = ref(10);
  const paginatedTraceGroups = computed(() => {
    const start = (tracesPage.value - 1) * tracesPageSize.value;
    return groupedTraces.value.slice(start, start + tracesPageSize.value);
  });

  const totalTraceErrors = computed(() =>
    tracesStore.traces.reduce((s, t) => s + t.errorCount, 0),
  );

  function handleTraceClick(trace: TraceSummary) {
    router.push(`/traces/${trace.traceId}`);
  }

  const logErrorCount = computed(
    () => logsStore.logs.filter((l) => l.severityText === "error").length,
  );
  const logWarnCount = computed(
    () => logsStore.logs.filter((l) => l.severityText === "warn").length,
  );

  function viewTrace(traceId: string) {
    if (traceId) router.push(`/traces/${traceId}`);
  }

  const requestRateOption = computed<EChartsOption>(() => ({
    xAxis: { type: "time" },
    yAxis: { type: "value", name: "req/s" },
    series: (requestRateSeries.value ?? []).map((s) => ({
      type: "line" as const,
      name: s.name,
      data: s.data,
      itemStyle: s.color ? { color: s.color } : undefined,
      smooth: true,
    })),
  }));

  const errorRateOption = computed<EChartsOption>(() => ({
    xAxis: { type: "time" },
    yAxis: { type: "value", name: "%", nameGap: 12 },
    series: (errorRateSeries.value ?? []).map((s) => ({
      type: "line" as const,
      name: s.name,
      data: s.data,
      itemStyle: s.color ? { color: s.color } : undefined,
      smooth: true,
    })),
  }));

  const latencyOption = computed<EChartsOption>(() => ({
    xAxis: { type: "time" },
    yAxis: { type: "value", name: "ms" },
    series: (latencySeries.value ?? []).map((s) => ({
      type: "line" as const,
      name: s.name,
      data: s.data,
      itemStyle: s.color ? { color: s.color } : undefined,
      smooth: true,
    })),
  }));

  return {
    t,
    router,
    logsStore,
    tracesStore,
    exemplarsStore,
    expandedSignals,
    toggleSignal,
    totalEvents,
    eventsLoading,
    groupedTraces,
    correlatedViewMode,
    correlatedEventsBySnapshot,
    snapshotColumns,
    logColumns,
    exemplarColumns,
    snapshotPagination,
    traceExpandedGroups,
    toggleTraceGroup,
    tracesPage,
    tracesPageSize,
    paginatedTraceGroups,
    totalTraceErrors,
    handleTraceClick,
    logErrorCount,
    logWarnCount,
    viewTrace,
    selectedLog,
    showLogDrawer,
    handleLogClick,
    requestRateOption,
    errorRateOption,
    latencyOption,
  };
}
