import type { GraphDefinition } from "../types";

export const INF_VM_RESOURCE_GRAPHS: GraphDefinition[] = [
  // ┌──────────────────────────────────────────────────────────────────────────────
  // │ INF - VM Resource Graphs (INF10013–INF10020) — full-panel charts
  // └──────────────────────────────────────────────────────────────────────────────
  {
    graphId: "INF10013",
    module: "INF",
    title: "VM CPU Usage",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "vCPU",
    description:
      "CPU usage in vCPU cores (usage% × cores) over time — all VMs or filtered to a single VM",
    dataSource:
      "getVMMetrics().cpu.usage × cpu.cores / 100 | infraStore.filteredVMs[].cpu.usage × cores / 100",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'cpu.usage' AGGREGATE avg(value) GROUP BY vm_id INTERVAL {{interval}}",
        legend: "CPU Usage (vCPU)",
        legendFormat: "{{vm_id}}",
        seriesKey: "vm_id",
      },
      {
        dialect: "promql",
        expression:
          'sum(rate(node_cpu_seconds_total{mode!="idle"}[$__rate_interval])) by (instance)',
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/infra/infra-components/CPUGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "INF10014",
    module: "INF",
    title: "VM CPU Utilization",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "%",
    description:
      "CPU utilization percentage — all VMs or filtered to a single VM",
    dataSource: "getVMMetrics().cpu.usage | infraStore.filteredVMs[].cpu.usage",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'cpu.usage' AGGREGATE avg(value) GROUP BY vm_id INTERVAL {{interval}}",
        legend: "CPU Utilization",
        legendFormat: "{{vm_id}}",
        seriesKey: "vm_id",
      },
      {
        dialect: "promql",
        expression:
          'avg by (instance) (1 - rate(node_cpu_seconds_total{mode="idle"}[$__rate_interval]))',
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/infra/infra-components/CPUGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "INF10015",
    module: "INF",
    title: "VM Memory Usage",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "GB",
    description:
      "Memory used (GB) over time — all VMs or filtered to a single VM",
    dataSource:
      "getVMMetrics().memory.used | infraStore.filteredVMs[].memory.used",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'memory.used' AGGREGATE avg(value) GROUP BY vm_id INTERVAL {{interval}}",
        legend: "Memory Used",
        legendFormat: "{{vm_id}}",
        seriesKey: "vm_id",
      },
      {
        dialect: "promql",
        expression:
          "node_memory_MemTotal_bytes - node_memory_MemAvailable_bytes",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/infra/infra-components/RAMGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "INF10016",
    module: "INF",
    title: "VM Memory Utilization",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "%",
    description:
      "Memory utilization percentage — all VMs or filtered to a single VM",
    dataSource:
      "getVMMetrics().memory.usedPercent | infraStore.filteredVMs[].memory.usedPercent",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'memory.usedPercent' AGGREGATE avg(value) GROUP BY vm_id INTERVAL {{interval}}",
        legend: "Memory Utilization",
        legendFormat: "{{vm_id}}",
        seriesKey: "vm_id",
      },
      {
        dialect: "promql",
        expression:
          "(1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes) * 100",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/infra/infra-components/RAMGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "INF10017",
    module: "INF",
    title: "VM Disk Usage",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "GB",
    description:
      "Disk used (GB) over time — all VMs or filtered to a single VM",
    dataSource: "getVMMetrics().disk.used | infraStore.filteredVMs[].disk.used",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'disk.used' AGGREGATE avg(value) GROUP BY vm_id INTERVAL {{interval}}",
        legend: "Disk Used",
        legendFormat: "{{vm_id}}",
        seriesKey: "vm_id",
      },
      {
        dialect: "promql",
        expression:
          'node_filesystem_size_bytes{mountpoint="/"} - node_filesystem_avail_bytes{mountpoint="/"}',
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/infra/infra-components/StorageGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "INF10018",
    module: "INF",
    title: "VM Disk Utilization",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "%",
    description:
      "Disk utilization percentage — all VMs or filtered to a single VM",
    dataSource:
      "getVMMetrics().disk.usedPercent | infraStore.filteredVMs[].disk.usedPercent",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'disk.usedPercent' AGGREGATE avg(value) GROUP BY vm_id INTERVAL {{interval}}",
        legend: "Disk Utilization",
        legendFormat: "{{vm_id}}",
        seriesKey: "vm_id",
      },
      {
        dialect: "promql",
        expression:
          '(1 - node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"}) * 100',
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/infra/infra-components/StorageGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "INF10019",
    module: "INF",
    title: "VM Network I/O",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "MB/s",
    description: "Network I/O rate (MB/s) — all VMs or filtered to a single VM",
    dataSource:
      "getVMMetrics().network.bytesRecv + bytesSent | infraStore.filteredVMs[].network",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name IN ('network.bytesRecv', 'network.bytesSent') AGGREGATE sum(value) GROUP BY vm_id INTERVAL {{interval}}",
        legend: "Network I/O",
        legendFormat: "{{vm_id}}",
        seriesKey: "vm_id",
      },
      {
        dialect: "promql",
        expression:
          "rate(node_network_receive_bytes_total[$__rate_interval]) + rate(node_network_transmit_bytes_total[$__rate_interval])",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/infra/infra-components/NetworkGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "INF10020",
    module: "INF",
    title: "VM Network Utilization",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "KB/s",
    description:
      "Network throughput rate (KB/s) — all VMs or filtered to a single VM",
    dataSource:
      "computed rate from getVMMetrics network bytes | infraStore.filteredVMs[].network",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name IN ('network.bytesRecv', 'network.bytesSent') AGGREGATE rate(value) GROUP BY vm_id INTERVAL {{interval}}",
        legend: "Network Rate",
        legendFormat: "{{vm_id}}",
        seriesKey: "vm_id",
      },
      {
        dialect: "promql",
        expression:
          "(rate(node_network_receive_bytes_total[$__rate_interval]) + rate(node_network_transmit_bytes_total[$__rate_interval])) / 1024",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/infra/infra-components/NetworkGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "INF10021",
    module: "INF",
    title: "Conntrack Table Usage",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "entries",
    description:
      "Netfilter connection-tracking table usage vs limit. Requires the TFO-Agent nodeexporter collector (conntrack) to be enabled.",
    dataSource: "network.conntrackEntries / network.conntrackLimit | vm_metrics (heartbeat)",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH vm_metrics WHERE metric_name IN ('network.conntrackEntries', 'network.conntrackLimit') AGGREGATE sum(value) GROUP BY metric_name INTERVAL {{interval}}",
        legend: "Conntrack",
        legendFormat: "{{metric_name}}",
        seriesKey: "metric_name",
      },
      {
        dialect: "promql",
        expression: "node_conntrack_entries",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/infra/infra-components/NetworkGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "INF10022",
    module: "INF",
    title: "Socket Statistics",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "sockets",
    description:
      "TCP/UDP sockets in-use and in TIME_WAIT (from /proc/net/sockstat). Requires the TFO-Agent nodeexporter collector (sockstat) to be enabled.",
    dataSource: "network.sockstat* | vm_metrics (heartbeat)",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH vm_metrics WHERE metric_name IN ('network.sockstatTcpInuse', 'network.sockstatTcpTimeWait', 'network.sockstatUdpInuse', 'network.sockstatSocketsUsed') AGGREGATE sum(value) GROUP BY metric_name INTERVAL {{interval}}",
        legend: "Sockets",
        legendFormat: "{{metric_name}}",
        seriesKey: "metric_name",
      },
      {
        dialect: "promql",
        expression: "node_sockstat_TCP_inuse",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/infra/infra-components/NetworkGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "INF10023",
    module: "INF",
    title: "TCP Connection States",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "connections",
    description:
      "TCP connections per state (ESTABLISHED, TIME_WAIT, …) across monitored hosts. Fed from heartbeat systemInfo tallies.",
    dataSource: "network.tcpConnectionStates by (state) | vm_metrics (heartbeat)",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH vm_metrics WHERE metric_name = 'network.tcpConnectionStates' AGGREGATE sum(value) GROUP BY state INTERVAL {{interval}}",
        legend: "TCP States",
        legendFormat: "{{state}}",
        seriesKey: "state",
      },
      {
        dialect: "promql",
        expression: "node_tcp_connection_states",
        legendFormat: "{{state}}",
        seriesKey: "state",
      },
    ],
    view: "monitoring/infra/infra-components/NetworkGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "INF10024",
    module: "INF",
    title: "Network Errors",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "errors",
    description:
      "Inbound and outbound interface error counters (from /proc/net/dev). Requires the TFO-Agent nodeexporter collector (netdev) to be enabled.",
    dataSource: "network.errIn / network.errOut | vm_metrics (heartbeat)",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH vm_metrics WHERE metric_name IN ('network.errIn', 'network.errOut') AGGREGATE sum(value) GROUP BY metric_name INTERVAL {{interval}}",
        legend: "Errors",
        legendFormat: "{{metric_name}}",
        seriesKey: "metric_name",
      },
      {
        dialect: "promql",
        expression: "rate(node_network_receive_errs_total[5m])",
        legendFormat: "{{instance}} {{device}} in",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/infra/infra-components/NetworkGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
];
