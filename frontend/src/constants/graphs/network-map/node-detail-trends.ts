import type { GraphDefinition } from "../types";

export const NWM_NODE_DETAIL_TREND_GRAPHS: GraphDefinition[] = [
  // ── Node Detail right-panel trend charts (AGT10013 standard) ──
  {
    graphId: "NWM10921",
    module: "NWM",
    title: "Node Latency Trend",
    component: "TfoChartPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ms",
    description:
      "Per-node round-trip latency trend rendered in the network-map node detail panel.",
    dataSource: "network node latency time-series (mock) | node snapshot fallback",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'network.node.latency' AND node_id = {{node_id}} INTERVAL {{interval}}",
        legend: "Latency",
        legendFormat: "{{node_id}}",
        seriesKey: "node_id",
      },
    ],
    view: "monitoring/network-map/components/NodeDetailPanel.vue",
    position: "detail-trends",
    toggleable: false,
  },
  {
    graphId: "NWM10922",
    module: "NWM",
    title: "Node CPU Usage Trend",
    component: "TfoChartPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "%",
    description:
      "Per-node CPU usage trend rendered in the network-map node detail panel.",
    dataSource: "network node CPU time-series (mock) | node snapshot fallback",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'network.node.cpu.usage' AND node_id = {{node_id}} INTERVAL {{interval}}",
        legend: "CPU Usage",
        legendFormat: "{{node_id}}",
        seriesKey: "node_id",
      },
    ],
    view: "monitoring/network-map/components/NodeDetailPanel.vue",
    position: "detail-trends",
    toggleable: false,
  },
];
