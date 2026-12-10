import type { RouteRecordRaw } from "vue-router";

export const telemetryRoutes: RouteRecordRaw[] = [
  {
    path: "signals/metrics",
    name: "Metrics",
    component: () => import("@/views/telemetry/metrics/index.vue"),
    meta: { title: "Metrics", icon: "i-carbon-chart-line" },
  },
  {
    path: "signals/metrics/:name",
    name: "MetricDetail",
    component: () => import("@/views/telemetry/metrics/detail.vue"),
    meta: { title: "Metric Detail", hidden: true },
  },
  {
    path: "signals/logs",
    name: "Logs",
    component: () => import("@/views/telemetry/logs/index.vue"),
    meta: { title: "Logs", icon: "i-carbon-document" },
  },
  {
    path: "signals/logs/:id",
    name: "LogDetail",
    component: () => import("@/views/telemetry/logs/detail.vue"),
    meta: { title: "Log Detail", hidden: true },
  },
  {
    path: "signals/apm/traces",
    name: "Traces",
    component: () => import("@/views/telemetry/traces/index.vue"),
    meta: { title: "Traces", icon: "i-carbon-flow" },
  },
  {
    path: "signals/apm/traces/discover",
    name: "TraceDiscovery",
    component: () => import("@/views/telemetry/traces/index.vue"),
    meta: { title: "Trace Discovery", hidden: true },
  },
  {
    path: "signals/apm/traces/monitor",
    name: "TraceMonitor",
    component: () => import("@/views/telemetry/traces/monitor.vue"),
    meta: { title: "RED Monitor", icon: "i-carbon-dashboard" },
  },
  {
    path: "signals/apm/traces/alerts",
    name: "TraceAlerts",
    component: () => import("@/views/telemetry/traces/alerts.vue"),
    meta: { title: "Traces Alerts", hidden: true },
  },
  {
    path: "signals/apm/traces/waterfall/:traceId?",
    name: "TraceWaterfall",
    component: () => import("@/views/telemetry/traces/waterfall.vue"),
    meta: { title: "Waterfall Graph", hidden: true },
  },
  {
    path: "signals/apm/traces/flame/:traceId?",
    name: "TraceFlameGraph",
    component: () => import("@/views/telemetry/traces/flame.vue"),
    meta: { title: "Flame Graph", hidden: true },
  },
  {
    path: "signals/apm/traces/logs/:traceId?",
    name: "TraceRelatedLogs",
    component: () => import("@/views/telemetry/traces/logs.vue"),
    meta: { title: "Related Logs", hidden: true },
  },
  {
    path: "signals/apm/traces/:traceId",
    name: "TraceDetail",
    component: () => import("@/views/telemetry/traces/detail.vue"),
    meta: { title: "Trace Detail", hidden: true },
  },
  {
    path: "signals/apm/exemplars",
    name: "Exemplars",
    component: () => import("@/views/telemetry/exemplars/index.vue"),
    meta: { title: "Exemplars", icon: "i-carbon-link" },
  },
  {
    path: "signals/apm/correlations",
    name: "Correlations",
    component: () => import("@/views/telemetry/correlations/index.vue"),
    meta: { title: "Correlations", icon: "i-carbon-connect" },
  },
];
