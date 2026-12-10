import type { GraphDefinition } from "./types";

/**
 * Graph Registry — RUM / Real User Monitoring (RUM)
 *
 * Overview trend charts for the RUM dashboard (Wave 6). Series are fed from the
 * RUM ClickHouse tables (rum_sessions / rum_views / rum_errors); the Wave-6
 * frontend derives them client-side from the read API until a dedicated
 * timeseries endpoint lands (Wave 7). Each chart is grouped under a
 * TfoSectionCard in views/rum/.
 */
export const RUM_GRAPHS: GraphDefinition[] = [
  {
    graphId: "RUM10001",
    module: "RUM",
    title: "Sessions Over Time",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description: "User sessions started per interval across the selected window.",
    dataSource: "rum_sessions",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT toStartOfInterval(started_at, INTERVAL 1 HOUR) AS ts, count() AS sessions FROM rum_sessions GROUP BY ts ORDER BY ts",
        legendFormat: "sessions",
        seriesKey: "sessions",
      },
    ],
    view: "rum/index.vue",
    position: "overview-trends",
    toggleable: true,
  },
  {
    graphId: "RUM10002",
    module: "RUM",
    title: "Page Views Over Time",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description: "Page/route views recorded per interval across the selected window.",
    dataSource: "rum_views",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT toStartOfInterval(timestamp, INTERVAL 1 HOUR) AS ts, count() AS views FROM rum_views GROUP BY ts ORDER BY ts",
        legendFormat: "views",
        seriesKey: "views",
      },
    ],
    view: "rum/index.vue",
    position: "overview-trends",
    toggleable: true,
  },
  {
    graphId: "RUM10003",
    module: "RUM",
    title: "Web Vitals — p75 LCP & INP",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ms",
    description: "75th-percentile Largest Contentful Paint and Interaction to Next Paint.",
    dataSource: "rum_views",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT toStartOfInterval(timestamp, INTERVAL 1 HOUR) AS ts, quantile(0.75)(lcp_ms) AS p75_lcp FROM rum_views GROUP BY ts ORDER BY ts",
        legendFormat: "p75 LCP",
        seriesKey: "p75_lcp",
      },
      {
        dialect: "clickhouse",
        expression:
          "SELECT toStartOfInterval(timestamp, INTERVAL 1 HOUR) AS ts, quantile(0.75)(inp_ms) AS p75_inp FROM rum_views GROUP BY ts ORDER BY ts",
        legendFormat: "p75 INP",
        seriesKey: "p75_inp",
      },
    ],
    view: "rum/index.vue",
    position: "overview-vitals",
    toggleable: true,
  },
  {
    graphId: "RUM10004",
    module: "RUM",
    title: "Web Vitals — p75 CLS",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description: "75th-percentile Cumulative Layout Shift over the selected window.",
    dataSource: "rum_views",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT toStartOfInterval(timestamp, INTERVAL 1 HOUR) AS ts, quantile(0.75)(cls) AS p75_cls FROM rum_views GROUP BY ts ORDER BY ts",
        legendFormat: "p75 CLS",
        seriesKey: "p75_cls",
      },
    ],
    view: "rum/index.vue",
    position: "overview-vitals",
    toggleable: true,
  },
  {
    graphId: "RUM10005",
    module: "RUM",
    title: "JS Errors Over Time",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "count",
    description: "JavaScript errors captured per interval across the selected window.",
    dataSource: "rum_errors",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT toStartOfInterval(timestamp, INTERVAL 1 HOUR) AS ts, count() AS errors FROM rum_errors GROUP BY ts ORDER BY ts",
        legendFormat: "errors",
        seriesKey: "errors",
      },
    ],
    view: "rum/index.vue",
    position: "overview-errors",
    toggleable: true,
  },

  // ── Performance page (Wave 7) — percentile Web Vitals deep-dive ────────────────
  {
    graphId: "RUM10006",
    module: "RUM",
    title: "LCP — p50 / p75 / p95",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ms",
    description: "Largest Contentful Paint percentiles over the selected window.",
    dataSource: "rum_views",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT toStartOfInterval(timestamp, INTERVAL 1 HOUR) AS ts, quantile(0.50)(lcp_ms) AS p50, quantile(0.75)(lcp_ms) AS p75, quantile(0.95)(lcp_ms) AS p95 FROM rum_views GROUP BY ts ORDER BY ts",
        legendFormat: "LCP percentiles",
        seriesKey: "lcp",
      },
    ],
    view: "rum/performance/index.vue",
    position: "perf-responsiveness",
    toggleable: true,
  },
  {
    graphId: "RUM10007",
    module: "RUM",
    title: "INP — p50 / p75 / p95",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ms",
    description: "Interaction to Next Paint percentiles over the selected window.",
    dataSource: "rum_views",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT toStartOfInterval(timestamp, INTERVAL 1 HOUR) AS ts, quantile(0.50)(inp_ms) AS p50, quantile(0.75)(inp_ms) AS p75, quantile(0.95)(inp_ms) AS p95 FROM rum_views GROUP BY ts ORDER BY ts",
        legendFormat: "INP percentiles",
        seriesKey: "inp",
      },
    ],
    view: "rum/performance/index.vue",
    position: "perf-responsiveness",
    toggleable: true,
  },
  {
    graphId: "RUM10008",
    module: "RUM",
    title: "FCP & TTFB (p75)",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ms",
    description: "75th-percentile First Contentful Paint and Time To First Byte.",
    dataSource: "rum_views",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT toStartOfInterval(timestamp, INTERVAL 1 HOUR) AS ts, quantile(0.75)(fcp_ms) AS p75_fcp, quantile(0.75)(ttfb_ms) AS p75_ttfb FROM rum_views GROUP BY ts ORDER BY ts",
        legendFormat: "FCP / TTFB",
        seriesKey: "load",
      },
    ],
    view: "rum/performance/index.vue",
    position: "perf-loading",
    toggleable: true,
  },
  {
    graphId: "RUM10009",
    module: "RUM",
    title: "CLS — p50 / p75 / p95",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description: "Cumulative Layout Shift percentiles over the selected window.",
    dataSource: "rum_views",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT toStartOfInterval(timestamp, INTERVAL 1 HOUR) AS ts, quantile(0.50)(cls) AS p50, quantile(0.75)(cls) AS p75, quantile(0.95)(cls) AS p95 FROM rum_views GROUP BY ts ORDER BY ts",
        legendFormat: "CLS percentiles",
        seriesKey: "cls",
      },
    ],
    view: "rum/performance/index.vue",
    position: "perf-loading",
    toggleable: true,
  },

  // ── Errors page (Wave 7) — error trend + top types ────────────────────────────
  {
    graphId: "RUM10010",
    module: "RUM",
    title: "JS Errors Over Time",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "count",
    description: "JavaScript errors captured per interval across the selected window.",
    dataSource: "rum_errors",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT toStartOfInterval(timestamp, INTERVAL 1 HOUR) AS ts, sum(count) AS errors FROM rum_errors GROUP BY ts ORDER BY ts",
        legendFormat: "errors",
        seriesKey: "errors",
      },
    ],
    view: "rum/errors/index.vue",
    position: "errors-trend",
    toggleable: true,
  },
  {
    graphId: "RUM10011",
    module: "RUM",
    title: "Top Error Types",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "count",
    description: "Aggregated JS error occurrences grouped by error type.",
    dataSource: "rum_errors",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT type, sum(count) AS errors FROM rum_errors GROUP BY type ORDER BY errors DESC LIMIT 8",
        legendFormat: "{{type}}",
        seriesKey: "type",
      },
    ],
    view: "rum/errors/index.vue",
    position: "errors-types",
    toggleable: true,
  },

  // ── Resources page (Wave 7) — slowest + by-host ───────────────────────────────
  {
    graphId: "RUM10012",
    module: "RUM",
    title: "Slowest Resources",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "ms",
    description: "Highest-duration resource requests (fetch/XHR) in the window.",
    dataSource: "rum_resources",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT concat(method, ' ', url_path) AS resource, max(duration_ms) AS duration FROM rum_resources GROUP BY resource ORDER BY duration DESC LIMIT 8",
        legendFormat: "{{resource}}",
        seriesKey: "resource",
      },
    ],
    view: "rum/resources/index.vue",
    position: "resources-slowest",
    toggleable: true,
  },
  {
    graphId: "RUM10013",
    module: "RUM",
    title: "Requests by Host",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "count",
    description: "Resource request volume grouped by URL host.",
    dataSource: "rum_resources",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT url_host, count() AS requests FROM rum_resources GROUP BY url_host ORDER BY requests DESC LIMIT 8",
        legendFormat: "{{url_host}}",
        seriesKey: "url_host",
      },
    ],
    view: "rum/resources/index.vue",
    position: "resources-by-host",
    toggleable: true,
  },
  {
    graphId: "RUM10014",
    module: "RUM",
    title: "Sessions over Time",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description: "Real-user session count per time bucket across the window.",
    dataSource: "rum_timeseries",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT toStartOfInterval(timestamp, INTERVAL 5 MINUTE) AS ts, uniqExact(session_id) AS sessions FROM rum_views GROUP BY ts ORDER BY ts",
        legendFormat: "sessions",
        seriesKey: "sessions",
      },
    ],
    view: "rum/sessions/index.vue",
    position: "sessions-volume",
    toggleable: true,
  },
  {
    graphId: "RUM10015",
    module: "RUM",
    title: "Page Views over Time",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description: "Page-view count per time bucket across the window.",
    dataSource: "rum_timeseries",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT toStartOfInterval(timestamp, INTERVAL 5 MINUTE) AS ts, count() AS views FROM rum_views GROUP BY ts ORDER BY ts",
        legendFormat: "views",
        seriesKey: "views",
      },
    ],
    view: "rum/sessions/index.vue",
    position: "sessions-volume",
    toggleable: true,
  },
  {
    graphId: "RUM10016",
    module: "RUM",
    title: "Views per Session over Time",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "",
    description: "Average page views per session per time bucket (views / sessions).",
    dataSource: "rum_timeseries",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT toStartOfInterval(timestamp, INTERVAL 5 MINUTE) AS ts, count() / uniqExact(session_id) AS views_per_session FROM rum_views GROUP BY ts ORDER BY ts",
        legendFormat: "views/session",
        seriesKey: "views_per_session",
      },
    ],
    view: "rum/sessions/index.vue",
    position: "sessions-engagement",
    toggleable: true,
  },
  {
    graphId: "RUM10017",
    module: "RUM",
    title: "Error Rate over Time",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "percent",
    description: "Share of sessions with at least one error per time bucket.",
    dataSource: "rum_timeseries",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT toStartOfInterval(timestamp, INTERVAL 5 MINUTE) AS ts, 100 * countIf(error_count > 0) / count() AS error_rate FROM rum_views GROUP BY ts ORDER BY ts",
        legendFormat: "error rate",
        seriesKey: "error_rate",
      },
    ],
    view: "rum/sessions/index.vue",
    position: "sessions-engagement",
    toggleable: true,
  },
];
