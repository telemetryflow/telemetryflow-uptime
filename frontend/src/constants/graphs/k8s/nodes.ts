import type { GraphDefinition } from "../types";

export const K8S_NODE_GRAPHS: GraphDefinition[] = [
  {
    graphId: "K8S10025",
    module: "K8S",
    title: "Node Status over Time",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Ready, not-ready, and total node counts over time",
    dataSource: "nodeTimeSeries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "k8s.node.status{} by (resource_name)",
        legendFormat: "{{resource_name}}",
        seriesKey: "resource_name",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/OverviewSection.vue",
    position: "nodes-overview-chart",
    toggleable: true,
  },
  {
    graphId: "K8S10026",
    module: "K8S",
    title: "CPU Usage by Node",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "%",
    description: "CPU utilization percentage per node",
    dataSource: "cpuByNode",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "k8s.node.cpu.usage{} by (resource_name)",
        legendFormat: "{{resource_name}}",
        seriesKey: "resource_name",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/ResourcesSection.vue",
    position: "nodes-resources-col1",
    toggleable: true,
  },
  {
    graphId: "K8S10027",
    module: "K8S",
    title: "Memory Usage by Node",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "%",
    description: "Memory utilization percentage per node",
    dataSource: "memoryByNode",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "k8s.node.memory.usage{} by (resource_name)",
        legendFormat: "{{resource_name}}",
        seriesKey: "resource_name",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/ResourcesSection.vue",
    position: "nodes-resources-col2",
    toggleable: true,
  },
  {
    graphId: "K8S10028",
    module: "K8S",
    title: "Disk Usage by Node",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "%",
    description: "Disk utilization percentage per node",
    dataSource: "diskByNode",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "k8s.node.filesystem.usage{} by (resource_name)",
        legendFormat: "{{resource_name}}",
        seriesKey: "resource_name",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/ResourcesSection.vue",
    position: "nodes-resources-col3",
    toggleable: true,
  },
  {
    graphId: "K8S10029",
    module: "K8S",
    title: "Network I/O by Node",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "KiB/s",
    description: "Network throughput per node (receive + transmit)",
    dataSource: "networkByNode",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "k8s.node.network.io{} by (resource_name)",
        legendFormat: "{{resource_name}}",
        seriesKey: "resource_name",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/ResourcesSection.vue",
    position: "nodes-resources-col4",
    toggleable: true,
  },
  {
    graphId: "K8S10030",
    module: "K8S",
    title: "Disk Pressure",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Nodes reporting DiskPressure condition over time",
    dataSource: "diskPressure",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "k8s.node.condition.disk_pressure{} by (resource_name)",
        legendFormat: "{{resource_name}}",
        seriesKey: "resource_name",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/ConditionsSection.vue",
    position: "nodes-conditions-col1",
    toggleable: true,
  },
  {
    graphId: "K8S10031",
    module: "K8S",
    title: "Memory Pressure",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Nodes reporting MemoryPressure condition over time",
    dataSource: "memoryPressure",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "k8s.node.condition.memory_pressure{} by (resource_name)",
        legendFormat: "{{resource_name}}",
        seriesKey: "resource_name",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/ConditionsSection.vue",
    position: "nodes-conditions-col2",
    toggleable: true,
  },
  {
    graphId: "K8S10032",
    module: "K8S",
    title: "PID Pressure",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Nodes reporting PIDPressure condition over time",
    dataSource: "pidPressure",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "k8s.node.condition.pid_pressure{} by (resource_name)",
        legendFormat: "{{resource_name}}",
        seriesKey: "resource_name",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/ConditionsSection.vue",
    position: "nodes-conditions-col3",
    toggleable: true,
  },
  {
    graphId: "K8S10033",
    module: "K8S",
    title: "Network Unavailable",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Nodes reporting NetworkUnavailable condition over time",
    dataSource: "networkUnavailable",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "k8s.node.condition.network_unavailable{} by (resource_name)",
        legendFormat: "{{resource_name}}",
        seriesKey: "resource_name",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/ConditionsSection.vue",
    position: "nodes-conditions-col4",
    toggleable: true,
  },
  {
    "graphId": "K8S10192",
    "module": "K8S",
    "title": "CPU Usage by Node",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "%",
    "description": "CPU Usage by Node",
    "dataSource": "cpuByNode",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.node.cpu.usage{} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/nodes-components/ResourcesSection.vue",
    "position": "nodes-res-cpu-panel",
    "toggleable": true
  },
  {
    "graphId": "K8S10193",
    "module": "K8S",
    "title": "Memory Usage by Node",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "%",
    "description": "Memory Usage by Node",
    "dataSource": "memoryByNode",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.node.memory.usage{} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/nodes-components/ResourcesSection.vue",
    "position": "nodes-res-mem-panel",
    "toggleable": true
  },
  {
    "graphId": "K8S10194",
    "module": "K8S",
    "title": "Disk Usage by Node",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "%",
    "description": "Disk Usage by Node",
    "dataSource": "diskByNode",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.node.filesystem.usage{} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/nodes-components/ResourcesSection.vue",
    "position": "nodes-res-disk-panel",
    "toggleable": true
  },
  {
    "graphId": "K8S10195",
    "module": "K8S",
    "title": "Network I/O by Node",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "KiB/s",
    "description": "Network I/O by Node",
    "dataSource": "networkByNode",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.node.network.io{} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/nodes-components/ResourcesSection.vue",
    "position": "nodes-res-net-panel",
    "toggleable": true
  },
  {
    "graphId": "K8S10196",
    "module": "K8S",
    "title": "Node Status over Time",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "Node Status over Time",
    "dataSource": "nodeTimeSeries",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.node.status{} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/nodes-components/OverviewSection.vue",
    "position": "nodes-status-panel",
    "toggleable": true
  },
  {
    "graphId": "K8S10197",
    "module": "K8S",
    "title": "Disk Pressure",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "Disk Pressure",
    "dataSource": "diskPressure",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.node.condition.disk_pressure{} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/nodes-components/ConditionsSection.vue",
    "position": "nodes-cond-disk",
    "toggleable": true
  },
  {
    "graphId": "K8S10198",
    "module": "K8S",
    "title": "Memory Pressure",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "Memory Pressure",
    "dataSource": "memoryPressure",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.node.condition.memory_pressure{} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/nodes-components/ConditionsSection.vue",
    "position": "nodes-cond-mem",
    "toggleable": true
  },
  {
    "graphId": "K8S10199",
    "module": "K8S",
    "title": "PID Pressure",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "PID Pressure",
    "dataSource": "pidPressure",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.node.condition.pid_pressure{} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/nodes-components/ConditionsSection.vue",
    "position": "nodes-cond-pid",
    "toggleable": true
  },
  {
    "graphId": "K8S10200",
    "module": "K8S",
    "title": "Network Unavailable",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "Network Unavailable",
    "dataSource": "networkUnavailable",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.node.condition.network_unavailable{} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/nodes-components/ConditionsSection.vue",
    "position": "nodes-cond-net",
    "toggleable": true
  },
  {
    graphId: "K8S10192",
    module: "K8S",
    title: "Node Cpu By Node",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "%",
    description: "Node — cpu by node over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.node.cpu.usage{}) by (node)",
        legendFormat: "{{node}}",
        seriesKey: "node",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/ResourcesSection.vue",
    position: "nodes-cpuByNode",
    toggleable: true,
  },
  {
    graphId: "K8S10193",
    module: "K8S",
    title: "Node Mem By Node",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "%",
    description: "Node — mem by node over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.node.memory.usage{}) by (node)",
        legendFormat: "{{node}}",
        seriesKey: "node",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/ResourcesSection.vue",
    position: "nodes-memByNode",
    toggleable: true,
  },
  {
    graphId: "K8S10194",
    module: "K8S",
    title: "Node Disk By Node",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "%",
    description: "Node — disk by node over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.node.filesystem.usage{}) by (node)",
        legendFormat: "{{node}}",
        seriesKey: "node",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/ResourcesSection.vue",
    position: "nodes-diskByNode",
    toggleable: true,
  },
  {
    graphId: "K8S10195",
    module: "K8S",
    title: "Node Net By Node",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "KiB/s",
    description: "Node — net by node over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(container_network_transmit_bytes_total[5m]){}) by (node)",
        legendFormat: "{{node}}",
        seriesKey: "node",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/ResourcesSection.vue",
    position: "nodes-netByNode",
    toggleable: true,
  },
  {
    graphId: "K8S10196",
    module: "K8S",
    title: "Node Status Over Time",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Node — status over time over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_node_status_phase{}) by (node)",
        legendFormat: "{{node}}",
        seriesKey: "node",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/OverviewSection.vue",
    position: "nodes-statusOverTime",
    toggleable: true,
  },
  {
    graphId: "K8S10197",
    module: "K8S",
    title: "Node Disk Pressure",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Node — disk pressure over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.node.filesystem.usage{}) by (node)",
        legendFormat: "{{node}}",
        seriesKey: "node",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/ConditionsSection.vue",
    position: "nodes-diskPressure",
    toggleable: true,
  },
  {
    graphId: "K8S10198",
    module: "K8S",
    title: "Node Mem Pressure",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Node — mem pressure over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.node.memory.usage{}) by (node)",
        legendFormat: "{{node}}",
        seriesKey: "node",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/ConditionsSection.vue",
    position: "nodes-memPressure",
    toggleable: true,
  },
  {
    graphId: "K8S10199",
    module: "K8S",
    title: "Node Pid Pressure",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Node — pid pressure over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_node_status_condition{}) by (node)",
        legendFormat: "{{node}}",
        seriesKey: "node",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/ConditionsSection.vue",
    position: "nodes-pidPressure",
    toggleable: true,
  },
  {
    graphId: "K8S10200",
    module: "K8S",
    title: "Node Net Unavailable",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Node — net unavailable over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(container_network_receive_bytes_total[5m]){}) by (node)",
        legendFormat: "{{node}}",
        seriesKey: "node",
      },
    ],
    view: "monitoring/kubernetes/nodes-components/ConditionsSection.vue",
    position: "nodes-netUnavailable",
    toggleable: true,
  },

];
