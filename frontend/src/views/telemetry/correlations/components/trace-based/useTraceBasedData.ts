import { h, ref, computed, reactive, onMounted, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { TfoIcon, timeCell } from "@/platform";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import TfoTableHeaderCell from "@/platform/components/tables/TfoTableHeaderCell.vue";
import { NTag } from "naive-ui";
import type { EChartsOption } from "echarts";
import {
  useCorrelationsStore,
  useTracesStore,
  useAppStore,
} from "@/store";
import { formatDuration } from "@/utils/format";
import { withSortableColumns } from "@/utils";
import { useTelemetryGraph } from "@/composables/useTelemetryGraph";
import { useTimeRangeStore } from "@/platform/stores/time-range";

export function useTraceBasedData() {
  const { t } = useI18n();
  const router = useRouter();
  const appStore = useAppStore();
  const correlationsStore = useCorrelationsStore();
  const tracesStore = useTracesStore();
  const timeRangeStore = useTimeRangeStore();

  const traceIdInput = ref("");

  const tracePagination = reactive({
    page: 1,
    pageSize: 20,
    pageSizes: [10, 20, 50, 100, 200, 500, 1000, 10000],
    showSizePicker: true,
    showQuickJumper: true,
  });

  const { series: logVolumeSeries, refresh: refreshLogVolume } = useTelemetryGraph({
    signal: "logs",
    queryType: "series",
    aggregation: "count",
  });

  const { series: latencyPercentileSeries, refresh: refreshLatencyPercentile } = useTelemetryGraph({
    signal: "traces",
    queryType: "latency",
  });

  let refreshTimer: ReturnType<typeof setInterval> | null = null;

  function startTimer() {
    if (refreshTimer) clearInterval(refreshTimer);
    if (appStore.refreshInterval > 0) {
      refreshTimer = setInterval(() => {
        refreshLogVolume();
        refreshLatencyPercentile();
      }, appStore.refreshInterval);
    }
  }

  onMounted(() => startTimer());
  onUnmounted(() => { if (refreshTimer) clearInterval(refreshTimer); });
  watch(() => appStore.refreshInterval, () => startTimer());

  const recentCorrelatedTraces = computed(() => {
    const timelineData = correlationsStore.timelineTraces;
    const sourceTraces = timelineData.length > 0 ? timelineData : tracesStore.traces;
    if (sourceTraces.length === 0) return [];
    return sourceTraces.map((trace) => ({
      traceId: trace.traceId,
      service: trace.rootService,
      operation: trace.rootOperation,
      duration: trace.duration,
      timestamp: trace.startTime,
      spanCount: trace.spanCount,
      hasLogs: trace.hasLogs ?? false,
      errorCount: trace.errorCount,
      services: trace.services,
    }));
  });

  const serviceColors = [
    "#3b82f6", "#22c55e", "#f59e0b", "#8b5cf6", "#ec4899",
    "#06b6d4", "#f97316", "#14b8a6", "#6366f1", "#84cc16",
  ];

  function getServiceColor(service: string): string {
    let hash = 0;
    for (let i = 0; i < service.length; i++) {
      hash = service.charCodeAt(i) + ((hash << 5) - hash);
    }
    return serviceColors[Math.abs(hash) % serviceColors.length];
  }

  type CorrelatedTrace = (typeof recentCorrelatedTraces)["value"][number];

  const traceColumns = computed(() => withSortableColumns<CorrelatedTrace>([
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.timestamp"), caption: t("telemetry.correlations.captionTraceStartTime") }),
      key: "timestamp",
      width: 180,
      defaultSortOrder: "descend" as const,
      sorter: (a, b) => a.timestamp - b.timestamp,
      render: (row: CorrelatedTrace) => timeCell(row.timestamp),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.serviceOperation"), caption: t("telemetry.correlations.captionRootServiceOperation") }),
      key: "service",
      ellipsis: { tooltip: true },
      sorter: (a, b) => `${a.service}::${a.operation}`.localeCompare(`${b.service}::${b.operation}`),
      render: (row: CorrelatedTrace) =>
        h("div", { style: "display: flex; align-items: center; gap: 8px" }, [
          h(
            NTag,
            {
              size: "small",
              bordered: false,
              style: {
                backgroundColor: `${getServiceColor(row.service)}20`,
                color: getServiceColor(row.service),
                fontWeight: "600",
                flexShrink: "0",
              },
            },
            () => row.service,
          ),
          h(
            "span",
            { style: "font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap" },
            row.operation,
          ),
        ]),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.duration"), caption: t("telemetry.correlations.captionFastMediumSlow") }),
      key: "duration",
      width: 140,
      align: "right",
      sorter: (a, b) => a.duration - b.duration,
      render: (row: CorrelatedTrace) =>
        h(
          "span",
          {
            style: {
              fontFamily: "'SF Mono', Monaco, 'Courier New', monospace",
              fontWeight: "600",
              color: row.duration > 500 ? "#f59e0b" : "#22c55e",
            },
          },
          formatDuration(row.duration),
        ),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.spans"), caption: t("telemetry.correlations.captionSpanCount") }),
      key: "spanCount",
      width: 100,
      align: "center",
      sorter: (a, b) => a.spanCount - b.spanCount,
      render: (row: CorrelatedTrace) =>
        h(NTag, { size: "tiny", type: "info", round: true, bordered: false }, () =>
          h("span", { style: "display: flex; align-items: center; gap: 2px" }, [
            h(TfoIcon, { icon: "layers", width: 11, height: 11 }),
            ` ${row.spanCount}`,
          ]),
        ),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.logs"), caption: t("telemetry.correlations.captionHasCorrelatedLogs") }),
      key: "hasLogs",
      width: 120,
      align: "center",
      sorter: (a, b) => Number(b.hasLogs) - Number(a.hasLogs),
      render: (row: CorrelatedTrace) =>
        h(
          NTag,
          { size: "tiny", type: row.hasLogs ? "success" : "default", round: true, bordered: false },
          () =>
            h("span", { style: "display: flex; align-items: center; gap: 2px" }, [
              h(TfoIcon, { icon: "document", width: 11, height: 11 }),
              row.hasLogs ? ` ${t("telemetry.correlations.logs")}` : " —",
            ]),
        ),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.services"), caption: t("telemetry.correlations.captionServiceBreakdown") }),
      key: "services",
      width: 120,
      align: "center",
      sorter: (a, b) => a.services.length - b.services.length,
      render: (row: CorrelatedTrace) =>
        h(NTag, { size: "tiny", type: "warning", round: true, bordered: false }, () =>
          h("span", { style: "display: flex; align-items: center; gap: 2px" }, [
            h(TfoIcon, { icon: "network--3", width: 11, height: 11 }),
            ` ${row.services.length} ${t("telemetry.correlations.svcAbbr")}`,
          ]),
        ),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.errors"), caption: t("telemetry.correlations.captionErrorCount") }),
      key: "errorCount",
      width: 120,
      align: "center",
      sorter: (a, b) => a.errorCount - b.errorCount,
      render: (row: CorrelatedTrace) =>
        row.errorCount > 0
          ? h(NTag, { size: "tiny", type: "error", round: true, bordered: false }, () =>
              h("span", { style: "display: flex; align-items: center; gap: 2px" }, [
                h(TfoIcon, { icon: "warning", width: 11, height: 11 }),
                ` ${row.errorCount}`,
              ]),
            )
          : h("span", { style: "color: var(--n-text-color-3)" }, "0"),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.traceId"), caption: t("telemetry.correlations.captionFirst16Chars") }),
      key: "traceId",
      width: 180,
      sorter: (a, b) => a.traceId.localeCompare(b.traceId),
      render: (row: CorrelatedTrace) =>
        h(
          "code",
          { style: "font-family: 'SF Mono', Monaco, 'Courier New', monospace; color: var(--n-text-color-3)" },
          row.traceId.slice(0, 16) + "…",
        ),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.correlations.action"), caption: t("telemetry.correlations.captionOperationsLower") }),
      key: "actions",
      width: 80,
      align: "center",
      render: (row: CorrelatedTrace) =>
        h(TfoTableActions, {
          actions: [{ key: "view", icon: "magnify", label: t("telemetry.correlations.viewDetails"), variant: "primary" }],
          onAction: (key: string) => { if (key === "view") viewTrace(row.traceId); },
        }),
    },
  ]));

  const logVolumeOption = computed<EChartsOption>(() => ({
    xAxis: { type: "time" },
    yAxis: { type: "value" },
    series: (logVolumeSeries.value ?? []).map((s) => ({
      type: "line" as const,
      name: s.name,
      data: s.data,
      itemStyle: s.color ? { color: s.color } : undefined,
      smooth: true,
    })),
  }));

  const latencyPercentileOption = computed<EChartsOption>(() => ({
    xAxis: { type: "time" },
    yAxis: { type: "value", name: "ms" },
    series: (latencyPercentileSeries.value ?? []).map((s) => ({
      type: "line" as const,
      name: s.name,
      data: s.data,
      itemStyle: s.color ? { color: s.color } : undefined,
      smooth: true,
    })),
  }));

  function viewTrace(traceId: string) {
    if (traceId) router.push(`/traces/${traceId}`);
  }

  function searchByTraceId() {
    if (traceIdInput.value) router.push(`/traces/${traceIdInput.value}`);
  }

  return {
    t,
    traceIdInput,
    tracePagination,
    correlationsStore,
    recentCorrelatedTraces,
    traceColumns,
    logVolumeOption,
    latencyPercentileOption,
    viewTrace,
    searchByTraceId,
  };
}
