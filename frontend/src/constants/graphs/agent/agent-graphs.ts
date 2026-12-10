import type { GraphDefinition } from "../types";

export const AGT_AGENT_GRAPHS: GraphDefinition[] = [
  // ┌──────────────────────────────────────────────────────────────────────────────
  // │ AGT - Agent Graphs (AGT10017–AGT10024) — full-panel charts
  // └──────────────────────────────────────────────────────────────────────────────
  {
    graphId: "AGT10017",
    module: "AGT",
    title: "CPU Usage",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "vCPU",
    description:
      "CPU usage in vCPU cores (usage% × cores) over time — all agents or filtered to a single agent",
    dataSource:
      "healthChecks[].metrics.cpu.usage × cpu.cores / 100 | agentStore.filteredAgents[].metrics.cpu.usage × cores / 100",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'system.cpu.time' AGGREGATE avg(value) GROUP BY agent_id INTERVAL {{interval}}",
        legend: "CPU Usage (vCPU)",
        legendFormat: "{{agent_id}}",
        seriesKey: "agent_id",
      },
      {
        dialect: "promql",
        expression:
          'sum(rate(node_cpu_seconds_total{mode!="idle"}[$__rate_interval])) by (instance)',
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/agent/agent-components/AgentGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "AGT10018",
    module: "AGT",
    title: "CPU Utilization",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "%",
    description:
      "CPU utilization percentage — all agents or filtered to a single agent",
    dataSource:
      "healthChecks[].metrics.cpu.usage | agentStore.filteredAgents[].metrics.cpu.usage",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'system.cpu.utilization' AGGREGATE avg(value) GROUP BY agent_id INTERVAL {{interval}}",
        legend: "CPU Utilization",
        legendFormat: "{{agent_id}}",
        seriesKey: "agent_id",
      },
      {
        dialect: "promql",
        expression:
          'avg by (instance) (1 - rate(node_cpu_seconds_total{mode="idle"}[$__rate_interval]))',
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/agent/agent-components/AgentGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "AGT10019",
    module: "AGT",
    title: "Memory Usage",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "GB",
    description:
      "Memory used (GB) over time — all agents or filtered to a single agent",
    dataSource:
      "healthChecks[].metrics.memory.used | agentStore.filteredAgents[].metrics.memory.used",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'system.memory.usage' AND state = 'used' AGGREGATE avg(value) GROUP BY agent_id INTERVAL {{interval}}",
        legend: "Memory Used",
        legendFormat: "{{agent_id}}",
        seriesKey: "agent_id",
      },
      {
        dialect: "promql",
        expression:
          "node_memory_MemTotal_bytes - node_memory_MemAvailable_bytes",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/agent/agent-components/AgentGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "AGT10020",
    module: "AGT",
    title: "Memory Utilization",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "%",
    description:
      "Memory utilization percentage — all agents or filtered to a single agent",
    dataSource:
      "healthChecks[].metrics.memory.usedPercent | agentStore.filteredAgents[].metrics.memory.usedPercent",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'system.memory.utilization' AGGREGATE avg(value) GROUP BY agent_id INTERVAL {{interval}}",
        legend: "Memory Utilization",
        legendFormat: "{{agent_id}}",
        seriesKey: "agent_id",
      },
      {
        dialect: "promql",
        expression:
          "(1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes) * 100",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/agent/agent-components/AgentGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "AGT10021",
    module: "AGT",
    title: "Disk Usage",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "GB",
    description:
      "Disk used (GB) over time — all agents or filtered to a single agent",
    dataSource:
      "healthChecks[].metrics.disk[0].used | agentStore.filteredAgents[].metrics.disk[0].used",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'system.filesystem.usage' AND state = 'used' AGGREGATE avg(value) GROUP BY agent_id INTERVAL {{interval}}",
        legend: "Disk Used",
        legendFormat: "{{agent_id}}",
        seriesKey: "agent_id",
      },
      {
        dialect: "promql",
        expression:
          'node_filesystem_size_bytes{mountpoint="/"} - node_filesystem_avail_bytes{mountpoint="/"}',
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/agent/agent-components/AgentGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "AGT10022",
    module: "AGT",
    title: "Disk Utilization",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "%",
    description:
      "Disk utilization percentage — all agents or filtered to a single agent",
    dataSource:
      "healthChecks[].metrics.disk[0].usedPercent | agentStore.filteredAgents[].metrics.disk[0].usedPercent",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'system.filesystem.utilization' AGGREGATE avg(value) GROUP BY agent_id INTERVAL {{interval}}",
        legend: "Disk Utilization",
        legendFormat: "{{agent_id}}",
        seriesKey: "agent_id",
      },
      {
        dialect: "promql",
        expression:
          '(1 - node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"}) * 100',
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/agent/agent-components/AgentGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "AGT10023",
    module: "AGT",
    title: "Network I/O",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "KB/s",
    description:
      "Network bytes received + sent — all agents or filtered to a single agent",
    dataSource:
      "healthChecks[].metrics.network[0].bytesRecv + bytesSent | agentStore.filteredAgents[].metrics.network[0]",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name IN ('system.network.io') AGGREGATE sum(value) GROUP BY agent_id, direction INTERVAL {{interval}}",
        legend: "Network I/O",
        legendFormat: "{{agent_id}}",
        seriesKey: "agent_id",
      },
      {
        dialect: "promql",
        expression:
          "rate(node_network_receive_bytes_total[$__rate_interval]) + rate(node_network_transmit_bytes_total[$__rate_interval])",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/agent/agent-components/AgentGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "AGT10024",
    module: "AGT",
    title: "Network Utilization",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "infrastructure",
    unit: "KB/s",
    description:
      "Network throughput rate (KB/s) — all agents or filtered to a single agent",
    dataSource:
      "computed rate from healthChecks network bytes | agentStore.filteredAgents[].metrics.network[0].bytesRecvRate+bytesSentRate",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'system.network.io' AGGREGATE rate(value) GROUP BY agent_id INTERVAL {{interval}}",
        legend: "Network Rate",
        legendFormat: "{{agent_id}}",
        seriesKey: "agent_id",
      },
      {
        dialect: "promql",
        expression:
          "(rate(node_network_receive_bytes_total[$__rate_interval]) + rate(node_network_transmit_bytes_total[$__rate_interval])) / 1024",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/agent/agent-components/AgentGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
];
