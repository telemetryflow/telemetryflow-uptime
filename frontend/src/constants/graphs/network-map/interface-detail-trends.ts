import type { GraphDefinition } from "../types";

export const NWM_INTERFACE_DETAIL_TREND_GRAPHS: GraphDefinition[] = [
  // ── Interface Detail page trend charts (AGT10013 standard) ──
  {
    graphId: "NWM10930",
    module: "NWM",
    title: "Interface Bandwidth",
    component: "TfoChartPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "Mbps",
    description:
      "Interface inbound/outbound bandwidth trend on the interface detail page. SNMP polls a single point value; a time-series backend replaces the flat fill.",
    dataSource: "getInterface(bpsIn, bpsOut) SNMP snapshot",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name IN ('network.interface.bpsIn', 'network.interface.bpsOut') AND device_id = {{device_id}} AND if_index = {{if_index}} GROUP BY metric_name INTERVAL {{interval}}",
        legend: "Bandwidth",
        legendFormat: "{{metric_name}}",
        seriesKey: "metric_name",
      },
    ],
    view: "network/devices/interface.vue",
    position: "detail-charts",
    toggleable: false,
  },
  {
    graphId: "NWM10931",
    module: "NWM",
    title: "Interface Errors & Discards",
    component: "TfoChartPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "",
    description:
      "Interface error-rate and discard-rate trend on the interface detail page. SNMP polls a single point value; a time-series backend replaces the flat fill.",
    dataSource: "getInterface(errorRatePct, discardRatePct) SNMP snapshot",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name IN ('network.interface.errorRate', 'network.interface.discardRate') AND device_id = {{device_id}} AND if_index = {{if_index}} GROUP BY metric_name INTERVAL {{interval}}",
        legend: "Errors & Discards",
        legendFormat: "{{metric_name}}",
        seriesKey: "metric_name",
      },
    ],
    view: "network/devices/interface.vue",
    position: "detail-charts",
    toggleable: false,
  },
];
