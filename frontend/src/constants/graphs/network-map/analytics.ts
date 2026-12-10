import type { GraphDefinition } from "../types";

export const NWM_ANALYTICS_GRAPHS: GraphDefinition[] = [
  {
    "graphId": "NWM10901",
    "module": "NWM",
    "title": "Link Latency",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "metrics",
    "unit": "ms",
    "description": "Link Latency",
    "dataSource": "networkAnalytics.latencyTrend",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "Client-side aggregate from networkMapApi.getFlows() avgLatency over the global time range"
      }
    ],
    "view": "monitoring/network-map/components/NetworkAnalytics.vue",
    "position": "analytics-latency",
    "toggleable": true
  },
  {
    "graphId": "NWM10902",
    "module": "NWM",
    "title": "Throughput",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "metrics",
    "unit": "B/s",
    "description": "Throughput",
    "dataSource": "networkAnalytics.throughputTrend",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "Client-side aggregate from networkMapApi.getFlows() summed volumeSent over the global time range"
      }
    ],
    "view": "monitoring/network-map/components/NetworkAnalytics.vue",
    "position": "analytics-throughput",
    "toggleable": true
  },
  {
    "graphId": "NWM10903",
    "module": "NWM",
    "title": "Packet Loss",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "metrics",
    "unit": "%",
    "description": "Packet Loss",
    "dataSource": "networkAnalytics.packetLossTrend",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "Client-side aggregate from networkMapApi.getFlows() retransmit ratio over the global time range"
      }
    ],
    "view": "monitoring/network-map/components/NetworkAnalytics.vue",
    "position": "analytics-packet-loss",
    "toggleable": true
  },
  {
    "graphId": "NWM10911",
    "module": "NWM",
    "title": "Resolution Latency",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "metrics",
    "unit": "ms",
    "description": "Resolution Latency",
    "dataSource": "networkDns.latencyBuckets",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "Client-side per-bucket average latency from networkMapApi.getDns() records"
      }
    ],
    "view": "monitoring/network-map/components/NetworkDNS.vue",
    "position": "dns-latency",
    "toggleable": true
  },
  {
    "graphId": "NWM10912",
    "module": "NWM",
    "title": "Query Rate",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "metrics",
    "unit": "q/s",
    "description": "Query Rate",
    "dataSource": "networkDns.rateBuckets",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "Client-side per-bucket query counts from networkMapApi.getDns() records"
      }
    ],
    "view": "monitoring/network-map/components/NetworkDNS.vue",
    "position": "dns-query-rate",
    "toggleable": true
  },
  {
    graphId: "NWM10901",
    module: "NWM",
    title: "Link Latency",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "ms",
    description: "Per-link round-trip latency over time.",
    dataSource: "network_map",
    defaultQueries: [{ dialect: "promql", expression: "avg(network_link_latency_ms) by (link)", seriesKey: "link" }],
    view: "monitoring/network-map/components/NetworkAnalytics.vue",
    position: "trends",
    toggleable: true,
  },
  {
    graphId: "NWM10902",
    module: "NWM",
    title: "Link Throughput",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "B/s",
    description: "Per-link byte throughput over time.",
    dataSource: "network_map",
    defaultQueries: [{ dialect: "promql", expression: "sum(rate(network_link_bytes_total[5m])) by (link)", seriesKey: "link" }],
    view: "monitoring/network-map/components/NetworkAnalytics.vue",
    position: "trends",
    toggleable: true,
  },
  {
    graphId: "NWM10903",
    module: "NWM",
    title: "Packet Loss",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "%",
    description: "Per-link packet-loss ratio over time.",
    dataSource: "network_map",
    defaultQueries: [{ dialect: "promql", expression: "avg(network_link_packet_loss_ratio) by (link) * 100", seriesKey: "link" }],
    view: "monitoring/network-map/components/NetworkAnalytics.vue",
    position: "trends",
    toggleable: true,
  },
  {
    graphId: "NWM10911",
    module: "NWM",
    title: "DNS Latency",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "ms",
    description: "Per-resolver DNS query latency over time.",
    dataSource: "network_map",
    defaultQueries: [{ dialect: "promql", expression: "avg(dns_query_duration_ms) by (server)", seriesKey: "server" }],
    view: "monitoring/network-map/components/NetworkDNS.vue",
    position: "trends",
    toggleable: true,
  },
  {
    graphId: "NWM10912",
    module: "NWM",
    title: "DNS Query Rate",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "q/s",
    description: "Per-resolver DNS query rate over time.",
    dataSource: "network_map",
    defaultQueries: [{ dialect: "promql", expression: "sum(rate(dns_queries_total[5m])) by (server)", seriesKey: "server" }],
    view: "monitoring/network-map/components/NetworkDNS.vue",
    position: "trends",
    toggleable: true,
  },
];
