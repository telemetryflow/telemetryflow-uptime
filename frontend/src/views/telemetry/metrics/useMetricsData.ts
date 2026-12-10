import { ref, reactive, onMounted, computed, watch, onUnmounted, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag, type DataTableColumns } from "naive-ui";
import { TfoTableTitleCell, TfoTableHeaderCell, TfoVolumeBars, createActionColumn } from "@/platform";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { EChartsOption } from "echarts";
import { useAppStore, useAuthStore } from "@/store";
import { useTimeRangeStore } from "@/platform/stores/time-range";
import { useMetricsStore } from "@/store/metrics";
import { metricsApi } from "@/api";
import { SERIES_COLORS } from "@/platform/charts/chart-colors";
import { tfoTooltipContainer, tfoTooltipHtml } from "@/platform/utils/tfoEChartsTooltip";
import { formatBarChartCategories, fmtAxisNum, formatBytes } from "@/utils/format";
import { calculateTrend, buildTrendConfig } from "@/utils";
import {
  useStatPanelsFromRegistry,
  type StatPanelTrendInfo,
} from "@/composables/useStatPanelsFromRegistry";
import { useTelemetryStats } from "@/composables/useTelemetryStats";

/** Clickable query preset. */
export interface QueryExample {
  label: string;
  query: string;
}

/** A single row in the "Available Metrics" datatable. */
export interface MetricRow {
  name: string;
  type: string;
  category: string;
  unit: string;
  description: string;
  cardinality: number | null;
  lastValue: number | null;
  lastUnit: string;
  /** Real per-metric volume sparkline for the Trend column. Empty until the
   *  catalog API returns a real histogram (no mock data — TELEMETRYFLOW_USE_MOCK=false). */
  trend: number[];
}

/**
 * Metrics page composable — owns ALL state, data fetching, timers, watchers,
 * and event handlers for the Metrics view. The thin `index.vue` orchestrator
 * consumes this and wires the returned values into self-contained section
 * components.
 */
export function useMetricsData() {
  const { t } = useI18n();
  const appStore = useAppStore();
  const authStore = useAuthStore();
  const metricsStore = useMetricsStore();
  const timeRangeStore = useTimeRangeStore();

  // Reusable telemetry stats — fetches metric names + stats from ClickHouse on
  // mount, auto-refreshes when global time range changes
  const {
    metricNames: chMetricNames,
    totalMetrics: totalMetricsCount,
    dataPoints: dataPointsCount,
    activeSeries: activeSeriesCount,
    avgRate: avgSampleRate,
    prevDataPoints: prevDataPointsCount,
    prevActiveSeries: prevActiveSeriesCount,
    prevAvgRate: prevAvgSampleRate,
    refresh: refreshTelemetryStats,
  } = useTelemetryStats({ fetchOnMount: true, syncTimeRange: true });

  const selectedMetric = ref<string>("");
  const queryInput = ref("");
  const metricsChartType = ref<ChartDisplayType>("line");
  const showSuggestions = ref(false);
  const selectedSuggestionIndex = ref(0);

  /**
   * Build trend info only when previous period has meaningful data.
   * Returns undefined to hide trend when previous period is empty (avoids
   * "+100%" noise).
   */
  function buildTrend(
    current: number,
    prev: number | undefined,
  ): StatPanelTrendInfo | undefined {
    if (prev === undefined || prev <= 0) return undefined;
    const raw = calculateTrend(current, prev);
    if (raw === 0) return undefined;
    const cfg = buildTrendConfig(raw);
    return {
      trend: cfg.direction,
      trendValue: cfg.value,
      trendSuffix: cfg.suffix,
    };
  }

  // Stat panel cards driven by the stat-panel-registry
  const statCards = useStatPanelsFromRegistry(
    ["MET20001", "MET20002", "MET20003", "MET20004"],
    {
      MET20001: totalMetricsCount,
      MET20002: dataPointsCount,
      MET20003: activeSeriesCount,
      MET20004: avgSampleRate,
    },
    {
      MET20002: computed(() => buildTrend(dataPointsCount.value, prevDataPointsCount.value)),
      MET20003: computed(() => buildTrend(activeSeriesCount.value, prevActiveSeriesCount.value)),
      MET20004: computed(() => buildTrend(avgSampleRate.value, prevAvgSampleRate.value)),
    },
    { sizeOverride: "default" },
  );

  // Derive a coarse category from the metric name (http / rpc / db / system /
  // runtime / custom) so the table can surface a Category column even when the
  // backend metadata does not carry one explicitly.
  function metricCategory(name: string): string {
    const n = name.toLowerCase();
    // Database monitoring metrics are emitted as `db.<engine>.*` (dotted) — match
    // that first so ClickHouse/Postgres/MySQL/etc. metrics land in "db" instead
    // of falling through to "custom".
    if (n.startsWith("db.") || n.startsWith("db_") || n.startsWith("database") || n.includes("sql")) return "db";
    if (n.startsWith("http_") || n.includes("http")) return "http";
    if (n.startsWith("rpc_") || n.includes("grpc")) return "rpc";
    if (n.startsWith("k8s.") || n.includes("kubernetes") || n.includes("container")) return "system";
    if (n.startsWith("process_") || n.startsWith("system") || n.startsWith("node_")) return "system";
    if (n.startsWith("runtime_") || n.includes("jvm") || n.includes("goroutine")) return "runtime";
    return "custom";
  }

  // Round to at most 2 decimals and drop trailing zeros ("1.50" → "1.5").
  function round2(n: number): number {
    return Math.round(n * 100) / 100;
  }

  // Human-readable duration: normalizes a millisecond value to the most readable
  // unit so we never render raw float garbage like "1.5147089999999999ms".
  function formatDuration(ms: number): string {
    const a = Math.abs(ms);
    if (a === 0) return "0ms";
    if (a < 0.001) return `${round2(ms * 1e6)}ns`;
    if (a < 1) return `${round2(ms * 1000)}µs`;
    if (a < 1000) return `${round2(ms)}ms`;
    if (a < 60_000) return `${round2(ms / 1000)}s`;
    if (a < 3_600_000) return `${round2(ms / 60_000)}min`;
    return `${round2(ms / 3_600_000)}h`;
  }

  // Format a metric sample value for display in a HUMAN-READABLE form, honoring
  // its unit: bytes → "60 GB", durations → scaled + rounded ("1.51ms",
  // "20.18s"), % → "45%", otherwise a rounded / compact k/M/B/T number.
  function formatMetricValue(value: number, unit: string): string {
    const u = (unit || "").toLowerCase();
    if (u === "bytes" || u === "by" || u === "b") return formatBytes(value);
    if (u === "ms" || u.includes("millisecond")) return formatDuration(value);
    if (u === "s" || u === "seconds" || u === "second") return formatDuration(value * 1000);
    if (u === "ns" || u === "nanoseconds") return formatDuration(value / 1e6);
    if (u === "us" || u === "µs" || u === "microseconds") return formatDuration(value / 1000);
    if (u === "%" || u === "percent" || u === "pct") return `${round2(value)}%`;
    // Unitless: compact k/M/B/T for large numbers, round small values so we
    // never show a long raw float (human-readable).
    return Math.abs(value) < 1000 ? String(round2(value)) : fmtAxisNum(value);
  }

  // Derive a human-readable CATEGORY from the metric namespace (the name minus
  // its leaf segment), so the "Available Metrics" cell always has a meaningful
  // subtitle to group/scan by — e.g. "v8js.memory.heap.used" → "V8js · Memory ·
  // Heap", "traces.calls" → "Traces". Replaces the useless "Metric <name>" help.
  function metricNamespaceLabel(name: string): string {
    const parts = name.split(/[._]/).filter(Boolean);
    if (parts.length <= 1) return t("telemetry.metrics.customMetric");
    return parts
      .slice(0, Math.min(3, parts.length - 1))
      .map((s) => s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase()))
      .join(" · ");
  }

  // Build table row data by joining metric names with metadata + catalog
  // (cardinality + last value come from the /metrics/catalog aggregation).
  const metricTableData = computed(() => {
    const metaMap = new Map(metricsStore.metadata.map((m) => [m.name, m]));
    const catMap = new Map(metricsStore.catalog.map((c) => [c.metricName, c]));
    return chMetricNames.value.map((name) => {
      const meta = metaMap.get(name);
      const cat = catMap.get(name);
      const unit = meta?.unit || cat?.unit || "—";
      // Use `||` (not `??`) so an empty-string type from a source without a
      // metric_type column falls through to the catalog value, then to "—".
      return {
        name,
        type: meta?.type || cat?.metricType || "—",
        category: metricCategory(name),
        unit,
        description: meta?.help ?? "—",
        cardinality: cat ? cat.cardinality : null,
        lastValue: cat ? cat.lastValue : null,
        lastUnit: cat?.unit || unit,
        // Real per-metric volume histogram from the catalog (like logs volume).
        // Empty until the backend catalog returns it — no mock data.
        trend: (cat?.histogram ?? []) as number[],
      };
    });
  });

  // Typing in the query input also filters the "Available Metrics" table, so the
  // table always reflects what the user is querying. Bidirectional substring
  // match: matches while the user types a partial term ("jemalloc") AND once the
  // query is a full expression that embeds a metric name
  // ("rate(db.clickhouse.events.InsertedRows[1m])"). Empty query → show all.
  const filteredMetricTableData = computed(() => {
    const q = queryInput.value.trim().toLowerCase();
    if (!q) return metricTableData.value;
    return metricTableData.value.filter((row) => {
      const name = row.name.toLowerCase();
      return name.includes(q) || q.includes(name);
    });
  });

  // Metric type color mapping for tags
  const metricTypeColorMap: Record<string, "success" | "info" | "warning" | "error"> = {
    counter: "success",
    gauge: "info",
    histogram: "warning",
    summary: "error",
  };

  // Metric category color mapping for tags
  const metricCategoryColorMap: Record<string, "success" | "info" | "warning" | "error" | "default"> = {
    http: "info",
    rpc: "info",
    db: "success",
    system: "default",
    runtime: "warning",
    custom: "default",
  };

  // ── Query examples (clickable presets) ──
  const queryExamples = computed<QueryExample[]>(() => [
    { label: t("telemetry.metrics.exampleHttpRps"), query: 'rate(http_server_requests_total{job="api-gateway"}[5m])' },
    { label: t("telemetry.metrics.exampleP99Latency"), query: "histogram_quantile(0.99, http_server_request_duration_seconds_bucket)" },
    { label: t("telemetry.metrics.exampleErrorRate"), query: 'rate(http_server_requests_total{status=~"5.."}[5m]) / rate(http_server_requests_total[5m])' },
    { label: t("telemetry.metrics.exampleDbConnections"), query: 'db_client_connections_usage{service="postgresql-primary"}' },
    { label: t("telemetry.metrics.exampleCacheHitRatio"), query: "rate(cache_hits_total[5m]) / (rate(cache_hits_total[5m]) + rate(cache_misses_total[5m]))" },
    { label: t("telemetry.metrics.exampleGoroutines"), query: 'runtime_go_goroutines{service="api-gateway"}' },
  ]);

  function applyExample(query: string) {
    queryInput.value = query;
    showSuggestions.value = false;
    executeQuery();
  }

  // Table columns for Available Metrics
  const metricsColumns = computed<DataTableColumns<MetricRow>>(() => [
    {
      title: () =>
        h(TfoTableHeaderCell, {
          label: t("telemetry.metrics.availableMetrics"),
          caption: t("telemetry.metrics.availableMetricsCaption"),
        }),
      key: "name",
      minWidth: 260,
      sorter: (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name),
      render: (row: { name: string; description: string }) =>
        h(TfoTableTitleCell, {
          title: row.name,
          // Always show a category subtitle so metrics can be grouped/scanned.
          // Prefer a real description; fall back to the humanized namespace.
          subtitle:
            row.description &&
            row.description !== "—" &&
            !row.description.startsWith("Metric ")
              ? row.description
              : metricNamespaceLabel(row.name),
          mono: true,
          accent: true,
          size: "sm",
        }),
    },
    {
      title: () =>
        h(TfoTableHeaderCell, {
          label: t("telemetry.metrics.type"),
          caption: t("telemetry.metrics.typeCaption"),
          align: "center",
        }),
      key: "type",
      width: 130,
      align: "center" as const,
      sorter: (a: { type: string }, b: { type: string }) => a.type.localeCompare(b.type),
      render: (row: { type: string }) =>
        row.type === "—"
          ? h("span", { class: "metric-cell-muted" }, row.type)
          : h(
              NTag,
              {
                size: "small",
                type: metricTypeColorMap[String(row.type).toLowerCase()] ?? "default",
                bordered: true,
              },
              { default: () => row.type },
            ),
    },
    {
      title: () =>
        h(TfoTableHeaderCell, {
          label: t("telemetry.metrics.category"),
          caption: t("telemetry.metrics.categoryCaption"),
          align: "center",
        }),
      key: "category",
      width: 130,
      align: "center" as const,
      sorter: (a: { category: string }, b: { category: string }) => a.category.localeCompare(b.category),
      render: (row: { category: string }) =>
        h(
          NTag,
          {
            size: "small",
            type: metricCategoryColorMap[String(row.category).toLowerCase()] ?? "default",
            bordered: true,
          },
          { default: () => row.category },
        ),
    },
    {
      title: () =>
        h(TfoTableHeaderCell, {
          label: t("telemetry.metrics.unit"),
          caption: t("telemetry.metrics.unitCaption"),
          align: "center",
        }),
      key: "unit",
      width: 110,
      align: "center" as const,
      sorter: (a: { unit: string }, b: { unit: string }) => a.unit.localeCompare(b.unit),
    },
    {
      title: () =>
        h(TfoTableHeaderCell, {
          label: t("telemetry.metrics.cardinality"),
          caption: t("telemetry.metrics.cardinalityCaption"),
          align: "right",
        }),
      key: "cardinality",
      width: 120,
      align: "right" as const,
      sorter: (a: { cardinality: number | null }, b: { cardinality: number | null }) =>
        (a.cardinality ?? -1) - (b.cardinality ?? -1),
      render: (row: { cardinality: number | null }) =>
        row.cardinality == null
          ? h("span", { class: "metric-cell-muted" }, "—")
          : h("span", { class: "metric-cell-mono" }, row.cardinality.toLocaleString("en-US")),
    },
    {
      title: () =>
        h(TfoTableHeaderCell, {
          label: t("telemetry.metrics.trend"),
          caption: t("telemetry.metrics.trendCaption"),
          align: "center",
        }),
      key: "trend",
      width: 170,
      align: "center" as const,
      render: (row: { trend: number[]; name: string }) => {
        const d = row.trend ?? [];
        if (d.length < 2) return h("span", { class: "metric-cell-muted" }, "—");
        // Real per-metric volume histogram rendered as a bar chart, matching
        // the Logs "volume" column (TfoVolumeBars). Green when rising, red when
        // falling over the window. richTooltip + timestamps enable the full
        // TFO tooltip (yyyy-mm-dd hh:mm:ss header + dashed divider + key:value).
        const up = d[d.length - 1] >= d[0];
        const { start, end } = appStore.globalTimeRange;
        const n = d.length;
        const timestamps = n > 1
          ? d.map((_, i) => start + ((end - start) * i) / (n - 1))
          : [start];
        return h(TfoVolumeBars, {
          data: d,
          color: up ? "#22c55e" : "#ef4444",
          richTooltip: true,
          unitLabel: t("telemetry.metrics.samples"),
          valueLabel: row.name,
          timestamps,
        });
      },
    },
    {
      title: () =>
        h(TfoTableHeaderCell, {
          label: t("telemetry.metrics.last"),
          caption: t("telemetry.metrics.lastCaption"),
          align: "right",
        }),
      key: "lastValue",
      width: 110,
      align: "right" as const,
      sorter: (a: { lastValue: number | null }, b: { lastValue: number | null }) =>
        (a.lastValue ?? Number.NEGATIVE_INFINITY) - (b.lastValue ?? Number.NEGATIVE_INFINITY),
      render: (row: { lastValue: number | null; lastUnit: string }) =>
        row.lastValue == null
          ? h("span", { class: "metric-cell-muted" }, "—")
          : h("span", { class: "metric-cell-mono" }, formatMetricValue(row.lastValue, row.lastUnit)),
    },
    createActionColumn<MetricRow>(
      [{ key: "detail", icon: "magnify", label: t("telemetry.metrics.detailAction") }],
      (key, row) => {
        if (key === "detail") openMetricDetail(row);
      },
    ),
  ]);

  // Pagination config for Available Metrics datatable (reactive to preserve
  // page state)
  const metricsPage = ref(1);
  const metricsPageSize = ref(10);
  const metricsPagination = reactive({
    page: metricsPage,
    pageSize: metricsPageSize,
    pageSizes: [10, 20, 50, 100, 200, 500, 1000, 10000],
    showSizePicker: true,
    showQuickJumper: true,
    prefix: ({ itemCount }: { itemCount: number | undefined }) => t("telemetry.metrics.paginationPrefix", { n: itemCount ?? 0 }),
    "onUpdate:page": (p: number) => { metricsPage.value = p; },
    "onUpdate:pageSize": (s: number) => {
      metricsPageSize.value = s;
      metricsPage.value = 1;
    },
  });

  // Reset to the first page whenever the query filter changes the result set,
  // so shrinking the list never leaves the user stranded on an empty page.
  watch(queryInput, () => {
    metricsPage.value = 1;
  });

  // Suggestions for autocomplete - show all metrics when input is empty or
  // filter when typing
  const suggestions = computed(() => {
    if (chMetricNames.value.length === 0) return [];

    if (!queryInput.value) {
      return chMetricNames.value.slice(0, 10);
    }

    const query = queryInput.value.toLowerCase();
    return chMetricNames.value
      .filter((name) => name.toLowerCase().includes(query))
      .slice(0, 10);
  });

  const chartData = computed(() => {
    return metricsStore.querySeries.map((series) => ({
      name: series.metric,
      data: series.values.map((v) => [v.timestamp, v.value] as [number, number]),
    }));
  });

  // ── Value distribution (REAL, derived from the queried series values) ──
  function percentile(sorted: number[], p: number): number {
    if (sorted.length === 0) return 0;
    const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
    return sorted[idx];
  }

  const metricDistribution = computed(() => {
    const values: number[] = [];
    for (const s of metricsStore.querySeries) for (const v of s.values) values.push(v.value);
    if (values.length === 0) {
      return { hasData: false, option: {} as EChartsOption, p50: 0, p75: 0, p90: 0, p95: 0, p99: 0, avg: 0 };
    }
    const sorted = [...values].sort((a, b) => a - b);
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    const BINS = 24;
    const width = (max - min) / BINS || 1;
    const counts = new Array(BINS).fill(0);
    for (const v of values) {
      const i = Math.min(BINS - 1, Math.floor((v - min) / width));
      counts[i]++;
    }
    const labels = counts.map((_, i) => fmtAxisNum(min + i * width));
    const p50 = percentile(sorted, 50);
    const p75 = percentile(sorted, 75);
    const p90 = percentile(sorted, 90);
    const p95 = percentile(sorted, 95);
    const p99 = percentile(sorted, 99);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    // Vertical dashed percentile markers positioned at their value bucket.
    const bucketIdx = (v: number) => Math.min(BINS - 1, Math.max(0, Math.floor((v - min) / width)));
    const markData = [
      { xAxis: bucketIdx(p50), name: "p50", color: "#22c55e" },
      { xAxis: bucketIdx(p95), name: "p95", color: "#f59e0b" },
      { xAxis: bucketIdx(p99), name: "p99", color: "#ef4444" },
    ].map((m) => ({
      xAxis: m.xAxis,
      lineStyle: { color: m.color, type: "dashed" as const, width: 1.5 },
      label: { show: true, formatter: m.name, color: m.color, position: "insideEndTop" as const },
    }));
    // Tight grid: bottom 60 clears the platform zoom slider (top ~52) so it
    // doesn't overlap the x-axis, while keeping the slider + bottom legend close
    // to the axis (the default bottom:86 leaves too big a gap). Named series so
    // the bottom legend renders; y-axis unit comes from the panel `unit` prop.
    const option: EChartsOption = {
      // TFO Component tooltip (same card design as the DOM TfoTooltip) via the
      // shared ECharts tooltip helper — consistent with every other TFO graph.
      tooltip: {
        trigger: "axis",
        ...tfoTooltipContainer(),
        confine: true,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        formatter: (p: any) => {
          const item = Array.isArray(p) ? p[0] : p;
          return tfoTooltipHtml({
            title: String(item.axisValue),
            subtitle: t("telemetry.metrics.valueDistribution"),
            rows: [
              {
                label: t("telemetry.metrics.samplesLabel"),
                value: Number(item.value).toLocaleString("en-US"),
                swatch: item.color,
              },
            ],
          });
        },
      },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "rgba(148,163,184,0.3)" } },
        axisLabel: { color: "#94a3b8", fontSize: 10, interval: 3 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } },
        axisLabel: { color: "#94a3b8", fontSize: 10 },
      },
      series: [
        {
          name: t("telemetry.metrics.count"),
          type: "bar",
          data: counts,
          itemStyle: { color: SERIES_COLORS[0] },
          emphasis: { focus: "series" as const },
          markLine: {
            symbol: "none",
            silent: true,
            data: markData,
          },
        },
      ],
    };
    return { hasData: true, option, p50, p75, p90, p95, p99, avg };
  });

  // ── Cardinality by tag (REAL, distinct label values per tag key) ──
  const metricCardinalityByTag = computed(() => {
    const entries = Object.entries(metricsStore.labels)
      .map(([key, vals]) => ({ key, count: (vals ?? []).length }))
      .filter((e) => e.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
    if (entries.length === 0) return { hasData: false, option: {} as EChartsOption };
    // Vertical category bars (tag → distinct-value count). Tight grid (bottom 60)
    // keeps the platform zoom slider + bottom legend close to the x-axis without
    // overlapping it. Named series for the legend; y-axis unit via panel `unit`.
    const option: EChartsOption = {
      xAxis: {
        type: "category",
        data: entries.map((e) => e.key),
        axisLine: { lineStyle: { color: "rgba(148,163,184,0.3)" } },
        axisLabel: { color: "#94a3b8", fontSize: 10, interval: 0, rotate: 30 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } },
        axisLabel: { color: "#94a3b8", fontSize: 10 },
      },
      series: [
        {
          name: t("telemetry.metrics.distinctValues"),
          type: "bar",
          data: entries.map((e) => e.count),
          itemStyle: { color: SERIES_COLORS[3] },
          barMaxWidth: 28,
          emphasis: { focus: "series" as const },
        },
      ],
    };
    return { hasData: true, option };
  });

  // Bar chart format for metrics
  const metricsBarCategories = computed(() => {
    if (!metricsStore.hasData || metricsStore.querySeries.length === 0) return [];
    const { start, end } = appStore.globalTimeRange;
    const firstSeries = metricsStore.querySeries[0];
    const timestamps = firstSeries.values.map((v) => v.timestamp);
    return formatBarChartCategories(timestamps, start, end, timeRangeStore.timezone);
  });

  const metricsBarSeries = computed(() => {
    return metricsStore.querySeries.map((series) => ({
      name: series.metric,
      data: series.values.map((v) => v.value),
    }));
  });

  // ── Auto-refresh timer (global refresh interval) ──
  let refreshTimer: ReturnType<typeof setInterval> | null = null;

  function refreshTelemetry() {
    // Refresh stats (composable) + catalog + re-run the active chart query with
    // the current global time range so live data keeps flowing on each tick.
    refreshTelemetryStats();
    refreshCatalog();
    if (queryInput.value) executeQuery();
  }

  function startTimer() {
    if (refreshTimer) clearInterval(refreshTimer);
    if (appStore.refreshInterval > 0) {
      refreshTimer = setInterval(refreshTelemetry, appStore.refreshInterval);
    }
  }

  // The "Available Metrics" row universe is the metric-names list, which the
  // backend always computes over a fixed 1h lookback (METRIC_NAMES_LOOKBACK_HOURS)
  // regardless of the picked time range. The catalog (Cardinality/Last/Trend)
  // merely ANNOTATES those names, so it must scan AT LEAST that same 1h window —
  // otherwise a narrower picked window (e.g. last 15m) returns fewer metrics than
  // the names list, leaving every extra name with blank Cardinality/Last/Trend.
  const NAMES_LOOKBACK_MS = 60 * 60 * 1000;

  function refreshCatalog() {
    const { start, end } = appStore.globalTimeRange;
    // Clamp the catalog start back to ≥1h so it always covers the names universe.
    // A wider user window is kept as-is (a superset still covers every name).
    const catalogStart = Math.min(start, Date.now() - NAMES_LOOKBACK_MS);
    metricsStore.fetchCatalog(catalogStart, end);
    // Keep the facet label set fresh on time-range change / auto-refresh, but
    // in its own stable ref so it never flickers from per-metric label fetches.
    void loadFacetLabels();
  }

  // Auto-run a default query so the Metrics Explorer chart (MET10005) opens with
  // a real graph instead of "no series". Fire a well-known default IMMEDIATELY on
  // mount — do NOT wait for the full metric-names list, which is a slow ClickHouse
  // query (~20s); waiting on it left the chart blank that whole time. The watcher
  // below is only a fallback for deployments where that eager metric is absent.
  let autoQueryDone = false;
  const PREFERRED_DEFAULT_METRICS = [
    "k8s.node.cpu.usage",
    "system.cpu.utilization",
    "system.cpu.usage",
    "container.cpu.usage",
    "node_cpu_seconds_total",
  ];
  // Run a default query so MET10005 opens with a graph. Marks the auto-query
  // "done" ONLY if it actually returned series — otherwise it clears the box so
  // a later attempt (the names-list fallback) can still fill the chart. This is
  // why it never leaves the chart stuck blank.
  async function tryAutoQuery(metric: string): Promise<void> {
    if (autoQueryDone || queryInput.value) return; // user typed / already filled
    queryInput.value = metric;
    await executeQuery();
    if (metricsStore.querySeries.length > 0) {
      autoQueryDone = true;
    } else if (queryInput.value === metric) {
      queryInput.value = ""; // attempt yielded nothing → let the fallback retry
    }
  }
  // Fallback: once the real name list loads, run a definitely-present metric
  // (a preferred one if available, else the first name) unless a query already
  // succeeded or the user typed their own.
  watch(chMetricNames, (names) => {
    if (autoQueryDone || queryInput.value || !names || names.length === 0) return;
    void tryAutoQuery(
      PREFERRED_DEFAULT_METRICS.find((m) => names.includes(m)) ?? names[0],
    );
  });

  // Fire the eager default query as soon as auth is ready. On a FRESH page load
  // the access token is kept in-memory and is briefly empty until the initial
  // refresh completes, so querying before then 401s (→ empty → blank chart). By
  // gating on auth readiness we fire at the earliest moment the request can
  // actually succeed — ~2-3s — instead of blank-until-the-slow-names-list (~20s).
  watch(
    () => authStore.isAuthenticated && !!authStore.accessToken,
    (ready) => {
      if (ready) void tryAutoQuery(PREFERRED_DEFAULT_METRICS[0]);
    },
    { immediate: true },
  );

  onMounted(() => {
    // Metric names + stats are fetched by useTelemetryStats composable
    // Fetch metadata for type/unit/description columns
    metricsStore.fetchMetadata();
    // Fetch per-metric catalog (cardinality + last value) for the table
    refreshCatalog();
    // Fetch ALL real label values into the facet's OWN stable state (not the
    // shared store.labels, which per-metric fetches overwrite → flicker).
    void loadFacetLabels();
    document.addEventListener("click", handleClickOutside);
    startTimer();
  });

  onUnmounted(() => {
    document.removeEventListener("click", handleClickOutside);
    if (refreshTimer) clearInterval(refreshTimer);
  });

  // Restart the auto-refresh timer when the user changes the refresh interval
  watch(() => appStore.refreshInterval, () => startTimer());

  function handleClickOutside(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest(".query-input-wrapper")) {
      showSuggestions.value = false;
    }
  }

  function handleInput() {
    // Always show suggestions when typing if we have metrics from ClickHouse
    if (chMetricNames.value.length > 0) {
      showSuggestions.value = true;
      selectedSuggestionIndex.value = 0;
    }
  }

  function selectSuggestion(metric: string) {
    queryInput.value = metric;
    showSuggestions.value = false;
    executeQuery();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (!showSuggestions.value || suggestions.value.length === 0) {
      return;
    }

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        selectedSuggestionIndex.value = Math.min(
          selectedSuggestionIndex.value + 1,
          suggestions.value.length - 1,
        );
        break;
      case "ArrowUp":
        event.preventDefault();
        selectedSuggestionIndex.value = Math.max(selectedSuggestionIndex.value - 1, 0);
        break;
      case "Tab":
      case "Enter":
        if (showSuggestions.value && suggestions.value.length > 0) {
          event.preventDefault();
          selectSuggestion(suggestions.value[selectedSuggestionIndex.value]);
        }
        break;
      case "Escape":
        showSuggestions.value = false;
        break;
    }
  }

  async function handleMetricSelect(metric: string) {
    selectedMetric.value = metric;
    queryInput.value = metric;
    await executeQuery();
  }

  // ── Metric Detail right-panel drawer ──
  const showDetailDrawer = ref(false);
  const detailMetricRow = ref<MetricRow | null>(null);
  const detailMetricLabels = ref<Record<string, string[]>>({});

  async function openMetricDetail(row: MetricRow) {
    detailMetricRow.value = row;
    detailMetricLabels.value = {};
    showDetailDrawer.value = true;
    // Fetch the REAL label set for this metric (no mock).
    try {
      await metricsStore.fetchLabels(row.name);
      detailMetricLabels.value = metricsStore.labels;
    } catch {
      detailMetricLabels.value = {};
    }
  }

  function closeMetricDetail() {
    showDetailDrawer.value = false;
    detailMetricRow.value = null;
  }

  // ── Facet sidebar (Service / Host / Environment) — REAL label values ──
  // Shape aligns with the platform TfoFacetGroup so it renders in the shared
  // TfoFacetSidebar (Logs-Patterns design). Per-value counts are omitted: the
  // /metrics/labels endpoint returns value lists only (no counts) — no mock.
  interface MetricFacet {
    name: string;
    key: string; // real label key used in the query matcher
    icon: string;
    values: { value: string }[];
    category?: string; // wildcard prefix (e.g. "DB", "HTTP") for grouping
  }
  // Pretty name + icon for well-known label keys. Any other REAL label key that
  // the /metrics/labels endpoint returns still becomes a facet group (like the
  // Logs Discover fields sidebar shows every real field) — so the facet is never
  // empty just because a metric uses non-standard attribute names.
  const FACET_META: Record<string, { name: string; icon: string }> = {
    service: { name: "Service", icon: "application" },
    "service.name": { name: "Service", icon: "application" },
    service_name: { name: "Service", icon: "application" },
    host: { name: "Host", icon: "bare-metal-server" },
    "host.name": { name: "Host", icon: "bare-metal-server" },
    hostname: { name: "Host", icon: "bare-metal-server" },
    instance: { name: "Instance", icon: "bare-metal-server" },
    environment: { name: "Environment", icon: "container-software" },
    env: { name: "Environment", icon: "container-software" },
    "deployment.environment": { name: "Environment", icon: "container-software" },
  };
  const FACET_PRIORITY = ["service", "host", "environment", "instance"];

  const facetSidebarCollapsed = ref(false);
  const facetSearchQuery = ref("");
  const expandedFacets = ref<Set<string>>(new Set(["service", "host", "environment"]));
  const selectedFacets = ref<Record<string, string[]>>({});

  // Dedicated, STABLE global label source for the facet sidebar. The shared
  // metricsStore.labels is overwritten by per-metric fetchLabels() calls (the
  // cardinality chart + the Detail panel), which made the facet list flicker /
  // vanish. facetLabels is fetched once on mount (+ on refresh) and only ever
  // holds the global label set, so the facet stays stable.
  const facetLabels = ref<Record<string, string[]>>({});
  async function loadFacetLabels() {
    try {
      const res = await metricsApi.getLabels();
      facetLabels.value = res.values || {};
    } catch {
      /* facets are best-effort; keep the last stable set on error */
    }
  }

  // Resolve display name + icon for a real label key, keeping display names
  // unique (fall back to the raw key when a pretty name is already taken).
  function facetNameFor(key: string, used: Set<string>): { name: string; icon: string } {
    const meta = FACET_META[key];
    let name = meta?.name ?? key;
    if (used.has(name.toLowerCase())) name = key;
    used.add(name.toLowerCase());
    return { name, icon: meta?.icon ?? "tag" };
  }

  // name(lowercased) → real label key, so facet selections map back to the
  // correct matcher regardless of any active facet search filter.
  const facetKeyByName = computed<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    const used = new Set<string>();
    for (const key of Object.keys(facetLabels.value)) {
      const { name } = facetNameFor(key, used);
      map[name.toLowerCase()] = key;
    }
    return map;
  });

  const metricFacets = computed<MetricFacet[]>(() => {
    const labels = facetLabels.value;
    const q = facetSearchQuery.value.trim().toLowerCase();
    const used = new Set<string>();
    const groups: MetricFacet[] = [];
    for (const [key, vals] of Object.entries(labels)) {
      if (!Array.isArray(vals) || vals.length === 0) continue;
      const { name, icon } = facetNameFor(key, used);
      let raw = [...new Set(vals.map(String))].sort((a, b) => a.localeCompare(b));
      if (q) raw = raw.filter((v) => v.toLowerCase().includes(q));
      if (!raw.length) continue;
      // Wildcard-prefix category = first token of the key (split on . or _),
      // e.g. db.namespace → "DB", http.route → "HTTP", client_http.method → "CLIENT".
      const category = key.toUpperCase().split(/[._]/)[0];
      groups.push({ name, key, icon, category, values: raw.map((value) => ({ value })) });
    }
    return groups.sort((a, b) => {
      const ai = FACET_PRIORITY.indexOf(a.key.toLowerCase());
      const bi = FACET_PRIORITY.indexOf(b.key.toLowerCase());
      // Priority facets (service/host/environment/instance) always first.
      if (ai !== -1 || bi !== -1) {
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      }
      // Then cluster by wildcard category, then alpha by name within it.
      const c = (a.category || "").localeCompare(b.category || "");
      return c !== 0 ? c : a.name.localeCompare(b.name);
    });
  });

  function toggleFacetExpanded(name: string) {
    const k = name.toLowerCase();
    const next = new Set(expandedFacets.value);
    next.has(k) ? next.delete(k) : next.add(k);
    expandedFacets.value = next;
  }

  function clearFacets() {
    selectedFacets.value = {};
    void applyFacetsToQuery();
  }

  function toggleFacet(facetName: string, value: string) {
    const key = facetName.toLowerCase();
    const cur = selectedFacets.value[key] ?? [];
    const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
    selectedFacets.value = { ...selectedFacets.value, [key]: next };
    void applyFacetsToQuery();
  }

  // Selecting facets re-runs the query with real label matchers appended to the
  // base metric name, so the chart/distribution/cardinality AND the "Available
  // Metrics" datatable (filtered off queryInput) all reflect the facet filter.
  async function applyFacetsToQuery() {
    // Resolve the bare metric name the matchers attach to. Prefer the metric in
    // the current query (strip any function wrapper + existing `{...}`), then the
    // metric being plotted, then the first available metric so a facet click
    // still does something before the user has typed a query.
    const raw = queryInput.value.trim();
    const base =
      extractMetricName(raw) ||
      metricsStore.querySeries[0]?.metric ||
      chMetricNames.value[0] ||
      "";
    if (!base) return;

    const matchers: string[] = [];
    for (const [nameLower, vals] of Object.entries(selectedFacets.value)) {
      const labelKey = facetKeyByName.value[nameLower];
      if (!labelKey || !vals.length) continue;
      if (vals.length === 1) matchers.push(`${labelKey}="${vals[0]}"`);
      else matchers.push(`${labelKey}=~"${vals.join("|")}"`);
    }
    queryInput.value = matchers.length ? `${base}{${matchers.join(",")}}` : base;
    await executeQuery();
  }

  // Pull the bare metric name out of an expression: `rate(http_reqs{a="b"}[1m])`
  // → `http_reqs`, `http_reqs{a="b"}` → `http_reqs`, `http_reqs` → `http_reqs`.
  function extractMetricName(expr: string): string {
    if (!expr) return "";
    const m = expr.match(/[a-zA-Z_:][a-zA-Z0-9_.:]*/);
    const token = m?.[0] ?? "";
    // Skip a leading function name (followed by `(`) e.g. rate(, sum(, avg(.
    if (token && expr[m!.index! + token.length] === "(") {
      const inner = expr.slice(m!.index! + token.length + 1);
      return extractMetricName(inner);
    }
    return token;
  }

  async function executeQuery() {
    if (!queryInput.value) return;

    const { start, end } = appStore.globalTimeRange;
    await metricsStore.fetchRangeData(queryInput.value, start, end);
    // Fetch REAL labels for the resolved metric so the cardinality-by-tag chart
    // has data (no mock). Use the first returned series' metric name.
    const metricName = metricsStore.querySeries[0]?.metric;
    if (metricName) {
      try {
        await metricsStore.fetchLabels(metricName);
      } catch {
        /* labels are best-effort for the cardinality chart */
      }
    }
  }

  function clearQuery() {
    queryInput.value = "";
  }

  // Unit of the currently-plotted metric (from metadata) so the chart y-axis can
  // render human-readable labels (bytes → "60 GB", ms → "420ms"); falls back to
  // the numeric k/M/B/T formatter when the metric has no known unit.
  const resultUnit = computed(() => {
    const seriesName = metricsStore.querySeries[0]?.metric ?? queryInput.value;
    const meta = metricsStore.metadata.find((m) => m.name === seriesName);
    return meta?.unit ?? "";
  });

  // Axis styling matched to the Overview "Request Rate" chart (HOM10005) so the
  // two read as one system: subtle grey axis/split lines + muted 10px labels.
  const AXIS_LINE_STYLE = { lineStyle: { color: "rgba(148,163,184,0.3)" } };
  const SPLIT_LINE_STYLE = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
  const AXIS_LABEL_STYLE = { color: "#94a3b8", fontSize: 10 };

  const metricsOption = computed<EChartsOption>(() => {
    // No grid/dataZoom override — TfoChart's platform defaults (tightened grid
    // bottom, zoom slider, bottom legend, human-readable y-axis) apply, same as
    // every other TFO graph. Tooltip also stays the platform default.
    const common: EChartsOption = {};
    const isArea = metricsChartType.value === "area";

    if (metricsChartType.value === "bar") {
      return {
        ...common,
        xAxis: { type: "category", data: metricsBarCategories.value, axisLine: AXIS_LINE_STYLE, axisLabel: { ...AXIS_LABEL_STYLE } },
        yAxis: { type: "value", scale: true, splitLine: SPLIT_LINE_STYLE, axisLabel: { ...AXIS_LABEL_STYLE } },
        series: metricsBarSeries.value.map((s, i) => ({
          name: s.name,
          type: "bar" as const,
          data: s.data,
          itemStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length] },
          emphasis: { focus: "series" as const },
        })),
      };
    }
    return {
      ...common,
      xAxis: { type: "time", axisLine: AXIS_LINE_STYLE, axisLabel: { ...AXIS_LABEL_STYLE } },
      // scale:true fits the axis to the data range so a low/flat metric (e.g. CPU
      // ~2%) fills the plot instead of being squished into a thin band at the
      // bottom of a 0-based axis (which read as "no graph").
      yAxis: { type: "value", scale: true, splitLine: SPLIT_LINE_STYLE, axisLabel: { ...AXIS_LABEL_STYLE } },
      series: chartData.value.map((s, i) => ({
        name: s.name,
        type: "line" as const,
        smooth: true,
        showSymbol: true,
        symbolSize: 5,
        symbol: "circle" as const,
        emphasis: { focus: "series" as const, itemStyle: { borderWidth: 2, borderColor: "#fff" } },
        data: s.data,
        lineStyle: { width: 2, color: SERIES_COLORS[i % SERIES_COLORS.length] },
        itemStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length] },
        areaStyle: isArea ? { opacity: 0.15 - i * 0.03 } : undefined,
      })),
    };
  });

  // Stats refresh is handled by useTelemetryStats; re-query chart data + refresh
  // the catalog (cardinality/last are window-scoped) when the time range
  // changes.
  watch(
    () => appStore.globalTimeRange,
    () => {
      refreshCatalog();
      if (queryInput.value) {
        executeQuery();
      }
    },
  );

  return {
    // stores
    appStore,
    metricsStore,
    // stat panels
    statCards,
    // query state
    queryInput,
    metricsChartType,
    showSuggestions,
    selectedSuggestionIndex,
    suggestions,
    queryExamples,
    // table
    metricsColumns,
    filteredMetricTableData,
    metricsPagination,
    chMetricNames,
    // chart
    metricsOption,
    resultUnit,
    metricDistribution,
    metricCardinalityByTag,
    // handlers
    handleInput,
    handleKeydown,
    selectSuggestion,
    applyExample,
    executeQuery,
    clearQuery,
    handleMetricSelect,
    // detail drawer
    showDetailDrawer,
    detailMetricRow,
    detailMetricLabels,
    openMetricDetail,
    closeMetricDetail,
    // facet sidebar
    metricFacets,
    selectedFacets,
    facetSidebarCollapsed,
    facetSearchQuery,
    expandedFacets,
    toggleFacet,
    toggleFacetExpanded,
    clearFacets,
  };
}
