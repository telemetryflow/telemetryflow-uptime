import { ref, computed, onMounted, onUnmounted, watch, h } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { storeToRefs } from "pinia";
import { TfoStatCard, timeCell } from "@/platform";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import TfoTableHeaderCell from "@/platform/components/tables/TfoTableHeaderCell.vue";
import { NTag } from "naive-ui";
import type { EChartsOption } from "echarts";
import { useTimeRangeStore } from "@/platform/stores/time-range";
import { tfoTooltipContainer, tfoTooltipHtml } from "@/platform/utils/tfoEChartsTooltip";
import { useAppStore, useExemplarsStore } from "@/store";
import type { Exemplar } from "@/types";
import { withSortableColumns } from "@/utils";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import { useTelemetryGraph } from "@/composables/useTelemetryGraph";
import { exemplarsApi } from "@/api";

export function useExemplarsData() {
  const { t } = useI18n();
  const router = useRouter();
  const appStore = useAppStore();
  const exemplarsStore = useExemplarsStore();
  const timeRangeStore = useTimeRangeStore();
  const { timezone } = storeToRefs(timeRangeStore);

  // Fixed palette for exemplar metric scatter series (TRC10005 uses fixed hex
  // colors, not the rotation, so the dots read clearly).
  const EXEMPLAR_COLORS = [
    "#3b82f6", "#22c55e", "#f59e0b", "#8b5cf6",
    "#ef4444", "#06b6d4", "#ec4899", "#14b8a6",
  ];

  const showDrawer = ref(false);

  const mvStats = ref<{ totalCount: number; distinctMetrics: number; distinctServices: number }>({
    totalCount: 0,
    distinctMetrics: 0,
    distinctServices: 0,
  });

  async function fetchStats() {
    const { start, end } = appStore.globalTimeRange;
    try {
      mvStats.value = await exemplarsApi.getStats({ start, end });
    } catch {
      // stats unavailable — fall back to client-side computation
    }
  }

  const clientExemplarCount = computed(() => exemplarsStore.filteredExemplars.length);
  const clientMetricCount = computed(() => {
    const names = new Set(exemplarsStore.filteredExemplars.map((e) => e.metricName));
    return names.size;
  });
  const clientServicesCount = computed(() => {
    const services = new Set(
      exemplarsStore.filteredExemplars
        .map((e) => e.serviceName || e.labels?.service_name || "")
        .filter(Boolean),
    );
    return services.size;
  });

  const exemplarCount = computed(() => mvStats.value.totalCount || clientExemplarCount.value);
  const metricCount = computed(() => mvStats.value.distinctMetrics || clientMetricCount.value);
  const linkedTracesCount = computed(
    () => new Set(exemplarsStore.filteredExemplars.map((e) => e.traceId)).size,
  );
  const servicesCount = computed(() => mvStats.value.distinctServices || clientServicesCount.value);

  const statCards = useStatPanelsFromRegistry(
    ["EXP20001", "EXP20002", "EXP20003", "EXP20004"],
    {
      EXP20001: exemplarCount,
      EXP20002: metricCount,
      EXP20003: linkedTracesCount,
      EXP20004: servicesCount,
    },
    undefined,
    { sizeOverride: "default" },
  );

  const METRIC_COLOR_PALETTE: Array<"info" | "success" | "warning" | "error"> = [
    "info", "success", "warning", "error",
  ];

  function getMetricColor(metricName: string): "info" | "success" | "warning" | "error" {
    const name = metricName.toLowerCase();
    if (name.includes("error") || name.includes("fail")) return "error";
    if (name.includes("duration") || name.includes("latency")) return "warning";
    if (name.startsWith("http_") || name.includes("request") || name.includes("call")) return "info";
    if (name.startsWith("grpc_") || name.startsWith("trace")) return "success";
    if (name.startsWith("database_") || name.startsWith("db_") || name.startsWith("cache_")) return "warning";
    const hash = name.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
    return METRIC_COLOR_PALETTE[hash % METRIC_COLOR_PALETTE.length];
  }

  function viewTrace(traceId: string) {
    router.push(`/traces/${traceId}`);
  }

  function selectExemplar(exemplar: Exemplar) {
    exemplarsStore.selectExemplar(exemplar);
    showDrawer.value = true;
  }

  function handleMetricFilter(metric: string) {
    exemplarsStore.setMetricFilter(metric);
  }

  const columns = computed(() => withSortableColumns<Exemplar>([
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.exemplars.columns.time"), caption: t("telemetry.exemplars.columns.timeCaption") }),
      key: "timestamp",
      width: 200,
      sorter: (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
      render: (row) => timeCell(row.timestamp),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.exemplars.columns.metric"), caption: t("telemetry.exemplars.columns.metricCaption") }),
      key: "metricName",
      width: 260,
      ellipsis: { tooltip: true },
      render: (row) =>
        h(NTag, {
          type: getMetricColor(row.metricName),
          size: "small",
          round: true,
          bordered: false,
        }, () => row.metricName),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.exemplars.value"), caption: t("telemetry.exemplars.columns.valueCaption") }),
      key: "value",
      width: 110,
      align: "right",
      sorter: (a, b) => a.value - b.value,
      render: (row) => row.value.toFixed(4),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.exemplars.traceId"), caption: t("telemetry.exemplars.columns.traceIdCaption") }),
      key: "traceId",
      width: 180,
      render: (row) =>
        h("span", {
          class: "mono",
          style: { color: "var(--primary)", cursor: "pointer" },
          onClick: () => viewTrace(row.traceId),
        }, row.traceId.slice(0, 16) + "…"),
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.exemplars.columns.service"), caption: t("telemetry.exemplars.columns.serviceCaption") }),
      key: "serviceName",
      width: 160,
      ellipsis: { tooltip: true },
      render: (row) => row.serviceName || row.labels?.service_name || "-",
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.exemplars.labelsSection"), caption: t("telemetry.exemplars.columns.labelsCaption") }),
      key: "labels",
      ellipsis: { tooltip: true },
      render: (row) =>
        Object.entries(row.labels ?? {})
          .filter(([k]) => k !== "service_name")
          .map(([k, v]) => `${k}=${v}`)
          .join(", ") || "-",
    },
    {
      title: () => h(TfoTableHeaderCell, { label: t("telemetry.exemplars.columns.action"), caption: t("telemetry.exemplars.columns.actionCaption") }),
      key: "actions",
      width: 80,
      align: "center",
      render: (row) =>
        h(TfoTableActions, {
          actions: [
            { key: "viewTrace", icon: "flow", label: t("telemetry.exemplars.viewTrace") },
            { key: "viewDetails", icon: "magnify", label: t("telemetry.exemplars.columns.viewDetails") },
          ],
          onAction: (key: string) => {
            if (key === "viewTrace") viewTrace(row.traceId);
            else if (key === "viewDetails") selectExemplar(row);
          },
        }),
    },
  ]));

  const {
    loading: chartLoading,
    refresh: refreshChart,
  } = useTelemetryGraph({
    signal: "exemplars",
    groupBy: "metric_name",
    aggregation: "avg",
  });

  // Build the chart series from the SAME exemplars shown in the table (grouped
  // by metric name) so the graph values always match the datatable — one series
  // per metric (e.g. traces.call, traces.duration). Falls back to the MV series
  // only when the store has no exemplars yet.
  const exemplarOption = computed<EChartsOption>(() => {
    // Group exemplars into one SCATTER series per metric (x = sample time,
    // y = metric value). `timestamp` is already normalized to UTC epoch ms by
    // the API layer, so it is used as-is (no re-parse → no timezone shift).
    const byMetric = new Map<string, [number, number][]>();
    for (const e of exemplarsStore.filteredExemplars) {
      const ts = Number(e.timestamp);
      if (!Number.isFinite(ts)) continue;
      if (!byMetric.has(e.metricName)) byMetric.set(e.metricName, []);
      byMetric.get(e.metricName)!.push([ts, e.value]);
    }

    const metricSeries = [...byMetric.entries()].map(([name, data], i) => ({
      type: "scatter" as const,
      name,
      symbolSize: 8,
      itemStyle: {
        color: EXEMPLAR_COLORS[i % EXEMPLAR_COLORS.length],
        opacity: 0.75,
      },
      data: data.sort((a, b) => a[0] - b[0]),
    }));

    // Always keep at least one scatter series so the plot structure (axes,
    // zoom slider) renders even with zero exemplars in the window — matching
    // the TRC10005 scatter, which always ships its Success/Error series.
    const series = metricSeries.length
      ? metricSeries
      : [{ type: "scatter" as const, name: t("telemetry.exemplars.chartTitle"), symbolSize: 8, data: [] as [number, number][] }];

    // Timezone-aware x-axis + item tooltip, mirroring TRC10005 (TraceScatterPlot).
    const tz = timezone.value || "UTC";
    const rangeMs = appStore.globalTimeRange.end - appStore.globalTimeRange.start;
    const isWide = rangeMs > 24 * 60 * 60 * 1000;
    const fmtTs = (value: number): string => {
      try {
        const parts = new Intl.DateTimeFormat("en-CA", {
          timeZone: tz,
          year: "numeric", month: "2-digit", day: "2-digit",
          hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
        }).formatToParts(new Date(Number(value)));
        const p: Record<string, string> = {};
        parts.forEach(({ type: ty, value: v }) => { p[ty] = v; });
        const time = `${p.hour}:${p.minute}:${p.second}`;
        return isWide ? `${p.year}-${p.month}-${p.day} ${time}` : time;
      } catch {
        return new Date(Number(value)).toISOString();
      }
    };

    return {
      xAxis: {
        type: "time",
        axisLabel: { color: "#94a3b8", fontSize: 10, formatter: fmtTs },
      },
      yAxis: {
        type: "value",
        name: t("telemetry.exemplars.chartTitle"),
        axisLabel: { color: "#94a3b8", fontSize: 10 },
      },
      tooltip: {
        trigger: "item",
        ...tfoTooltipContainer(),
        confine: true,
        formatter: (params: unknown) => {
          const pt = params as { seriesName: string; value: [number, number] };
          return tfoTooltipHtml({
            title: pt.seriesName,
            subtitle: fmtTs(Number(pt.value[0])),
            rows: [
              { label: t("telemetry.exemplars.value"), value: String(pt.value[1]) },
            ],
          });
        },
      },
      series,
    };
  });

  async function fetchStoreData() {
    const { start, end } = appStore.globalTimeRange;
    await Promise.all([
      exemplarsStore.fetchExemplars(start, end),
      fetchStats(),
    ]);
  }

  let refreshTimer: ReturnType<typeof setInterval> | null = null;

  function startTimer() {
    if (refreshTimer) clearInterval(refreshTimer);
    if (appStore.refreshInterval > 0) {
      refreshTimer = setInterval(() => {
        fetchStoreData();
        refreshChart();
      }, appStore.refreshInterval);
    }
  }

  onMounted(async () => {
    await fetchStoreData();
    startTimer();
  });

  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer);
  });

  watch(() => appStore.globalTimeRange, () => fetchStoreData());
  watch(() => appStore.refreshInterval, () => startTimer());

  return {
    t,
    showDrawer,
    exemplarsStore,
    statCards,
    columns,
    chartLoading,
    exemplarOption,
    getMetricColor,
    fetchStoreData,
    refreshChart,
    viewTrace,
    selectExemplar,
    handleMetricFilter,
  };
}
