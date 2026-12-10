import type { GraphDefinition } from "../types";

export const NWM_PILLAR_TREND_GRAPHS: GraphDefinition[] = [
  // ── VPN pillar trend charts (vpn/index.vue) ──
  {
    graphId: "NWM10101",
    module: "NWM",
    title: "VPN Throughput",
    component: "TfoChartPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description:
      "Aggregate VPN tunnel throughput (inbound/outbound bytes) across all active tunnels.",
    dataSource: "vpn.throughputTrend",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name IN ('network.vpn.bytesIn', 'network.vpn.bytesOut') GROUP BY metric_name INTERVAL {{interval}}",
        legendFormat: "{{metric_name}}",
        seriesKey: "metric_name",
      },
    ],
    view: "network/vpn/index.vue",
    position: "trend-charts",
    toggleable: false,
  },
  {
    graphId: "NWM10102",
    module: "NWM",
    title: "VPN Active Tunnels",
    component: "TfoChartPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "",
    description: "Count of active VPN tunnels over time.",
    dataSource: "vpn.activeTunnelsTrend",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'network.vpn.activeTunnels' INTERVAL {{interval}}",
        legendFormat: "Active Tunnels",
        seriesKey: "__name__",
      },
    ],
    view: "network/vpn/index.vue",
    position: "trend-charts",
    toggleable: false,
  },
  // ── Traffic pillar trend chart (traffic/index.vue) ──
  {
    graphId: "NWM10201",
    module: "NWM",
    title: "Traffic Bandwidth",
    component: "TfoChartPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description: "Aggregate network traffic bandwidth (inbound/outbound).",
    dataSource: "traffic.bandwidthTrend",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name IN ('network.traffic.bytesIn', 'network.traffic.bytesOut') GROUP BY metric_name INTERVAL {{interval}}",
        legendFormat: "{{metric_name}}",
        seriesKey: "metric_name",
      },
    ],
    view: "network/traffic/index.vue",
    position: "trend-charts",
    toggleable: false,
  },
  // ── DNS pillar trend charts (dns/index.vue + DnsQueryVolumeChart.vue) ──
  {
    graphId: "NWM10801",
    module: "NWM",
    title: "DNS Queries Per Second",
    component: "TfoChartPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "qps",
    description: "DNS query rate (queries per second) over time.",
    dataSource: "dns.queryRateTrend",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'network.dns.queryRate' INTERVAL {{interval}}",
        legendFormat: "Queries/s",
        seriesKey: "__name__",
      },
    ],
    view: "network/dns/index.vue",
    position: "trend-charts",
    toggleable: false,
  },
  {
    graphId: "NWM10802",
    module: "NWM",
    title: "DNS Query Volume",
    component: "TfoChartPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "",
    description: "DNS query volume broken down by response type.",
    dataSource: "dns.queryVolumeTrend",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'network.dns.queryVolume' GROUP BY response_type INTERVAL {{interval}}",
        legendFormat: "{{response_type}}",
        seriesKey: "response_type",
      },
    ],
    view: "network/dns/components/DnsQueryVolumeChart.vue",
    position: "trend-charts",
    toggleable: false,
  },
];
