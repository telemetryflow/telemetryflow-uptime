import type { GraphDefinition } from "../types";

export const SIN_DISCOVER_GRAPHS: GraphDefinition[] = [
  // ── Discover overview charts ────────────────────────────────────────────────
  {
    graphId: "SIN10010",
    module: "SIN",
    title: "Service Health Distribution",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "services",
    description: "Count of discovered services grouped by health status.",
    dataSource: "service_catalog",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "FETCH services | COUNT() BY health_status",
        legendFormat: "{{health_status}}",
        seriesKey: "health_status",
      },
    ],
    view: "monitoring/service-intelligence/components/SinDiscoverCharts.vue",
    position: "discover-charts",
    toggleable: false,
  },
  {
    graphId: "SIN10011",
    module: "SIN",
    title: "Top Services by Request Rate",
    component: "BarChart",
    chartType: "bar",
    signalType: "traces",
    unit: "req/s",
    description: "The 10 busiest services ranked by request throughput.",
    dataSource: "traces",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "FETCH traces | RATE() BY service_name | TOPK(10)",
        legendFormat: "{{service_name}}",
        seriesKey: "service_name",
      },
    ],
    view: "monitoring/service-intelligence/components/SinDiscoverCharts.vue",
    position: "discover-charts",
    toggleable: false,
  },
];
