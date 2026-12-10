import type { GraphDefinition } from "../types";

export const SIN_BACKENDS_GRAPHS: GraphDefinition[] = [
  // ── Backends charts ─────────────────────────────────────────────────────────
  {
    graphId: "SIN10016",
    module: "SIN",
    title: "Backend Request Rate",
    component: "BarChart",
    chartType: "bar",
    signalType: "traces",
    unit: "req/min",
    description:
      "Trace-derived request rate for each database/cache/queue the service depends on.",
    dataSource: "traces",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE service_name = $service AND span_kind = 'client' | RATE() BY db_system, net_peer_name",
        legendFormat: "{{net_peer_name}}",
        seriesKey: "net_peer_name",
      },
    ],
    view: "monitoring/service-intelligence/components/SinBackendCharts.vue",
    position: "backends-charts",
    toggleable: false,
  },
  {
    graphId: "SIN10017",
    module: "SIN",
    title: "Backend Latency",
    component: "BarChart",
    chartType: "bar",
    signalType: "traces",
    unit: "ms",
    description: "Trace-derived average call latency for each backing store.",
    dataSource: "traces",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE service_name = $service AND span_kind = 'client' | AVG(duration_ms) BY db_system, net_peer_name",
        legendFormat: "{{net_peer_name}}",
        seriesKey: "net_peer_name",
      },
    ],
    view: "monitoring/service-intelligence/components/SinBackendCharts.vue",
    position: "backends-charts",
    toggleable: false,
  },
];
