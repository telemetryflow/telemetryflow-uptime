import type { GraphDefinition } from "../types";

export const INF_VM_DETAIL_TREND_GRAPHS: GraphDefinition[] = [
  // ── VM Details right-panel "Resource Usage Trends" mini charts (AGT10013 standard) ──
  {
    graphId: "INF10025",
    module: "INF",
    title: "VM CPU Usage (Detail)",
    component: "TfoChartPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "%",
    description:
      "Per-VM CPU usage trend rendered in the VM detail right panel (Resource Usage Trends).",
    dataSource: "getVMMetrics(cpu.usage) | vm snapshot fallback",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'cpu.usage' AND vm_id = {{vm_id}} INTERVAL {{interval}}",
        legend: "CPU Usage",
        legendFormat: "{{vm_id}}",
        seriesKey: "vm_id",
      },
    ],
    view: "monitoring/infra/infra-components/infra-vm-details/InfraVMDetailsCharts.vue",
    position: "detail-trends",
    toggleable: false,
  },
  {
    graphId: "INF10026",
    module: "INF",
    title: "VM Memory Usage (Detail)",
    component: "TfoChartPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "%",
    description:
      "Per-VM memory used-percent trend rendered in the VM detail right panel (Resource Usage Trends).",
    dataSource: "getVMMetrics(memory.usedPercent) | vm snapshot fallback",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'memory.usedPercent' AND vm_id = {{vm_id}} INTERVAL {{interval}}",
        legend: "Memory Usage",
        legendFormat: "{{vm_id}}",
        seriesKey: "vm_id",
      },
    ],
    view: "monitoring/infra/infra-components/infra-vm-details/InfraVMDetailsCharts.vue",
    position: "detail-trends",
    toggleable: false,
  },
  {
    graphId: "INF10027",
    module: "INF",
    title: "VM Disk Usage (Detail)",
    component: "TfoChartPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "%",
    description:
      "Per-VM disk used-percent trend rendered in the VM detail right panel (Resource Usage Trends).",
    dataSource: "getVMMetrics(disk.usedPercent) | vm snapshot fallback",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'disk.usedPercent' AND vm_id = {{vm_id}} INTERVAL {{interval}}",
        legend: "Disk Usage",
        legendFormat: "{{vm_id}}",
        seriesKey: "vm_id",
      },
    ],
    view: "monitoring/infra/infra-components/infra-vm-details/InfraVMDetailsCharts.vue",
    position: "detail-trends",
    toggleable: false,
  },
  {
    graphId: "INF10028",
    module: "INF",
    title: "VM Network I/O (Detail)",
    component: "TfoChartPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "B",
    description:
      "Per-VM network receive/transmit throughput trend rendered in the VM detail right panel (Resource Usage Trends).",
    dataSource: "getVMMetrics(network.bytesRecv, network.bytesSent) | vm snapshot fallback",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name IN ('network.bytesRecv', 'network.bytesSent') AND vm_id = {{vm_id}} GROUP BY metric_name INTERVAL {{interval}}",
        legend: "Network I/O",
        legendFormat: "{{metric_name}}",
        seriesKey: "metric_name",
      },
    ],
    view: "monitoring/infra/infra-components/infra-vm-details/InfraVMDetailsCharts.vue",
    position: "detail-trends",
    toggleable: false,
  },
];
