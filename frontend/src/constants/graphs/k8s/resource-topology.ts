import type { GraphDefinition } from "../types";

export const K8S_RESOURCE_TOPOLOGY_GRAPHS: GraphDefinition[] = [
  {
    graphId: "K8S10121",
    module: "K8S",
    title: "CPU Requests by Namespace",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "millicores",
    description:
      "Workload CPU requests aggregated per namespace over time (stacked).",
    dataSource: "kubernetes_workloads",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.workload.cpu.request' AND cluster = $clusterId GROUP BY namespace, time INTERVAL 1m",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/resource-topology.vue",
    position: "resource-topology-cpu",
    toggleable: false,
  },
  {
    graphId: "K8S10122",
    module: "K8S",
    title: "Memory Requests by Namespace",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "mebibytes",
    description:
      "Workload memory requests aggregated per namespace over time (stacked).",
    dataSource: "kubernetes_workloads",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.workload.memory.request' AND cluster = $clusterId GROUP BY namespace, time INTERVAL 1m",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/resource-topology.vue",
    position: "resource-topology-memory",
    toggleable: false,
  },
  // ── Resource Detail drawer — per-workload mini trend charts (AGT10013) ────────
  {
    graphId: "K8S10330",
    module: "K8S",
    title: "Workload CPU Usage",
    component: "AreaChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "mcores",
    description: "Requested CPU (millicores) for the selected workload over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.workload.cpu.requests' AND workload_name = {{workload}}",
        legendFormat: "{{workload_name}}",
        seriesKey: "workload_name",
      },
    ],
    view: "monitoring/kubernetes/resource-topology-components/ResourceDetailDrawer.vue",
    position: "resource-detail-trends",
    toggleable: false,
  },
  {
    graphId: "K8S10331",
    module: "K8S",
    title: "Workload Memory Usage",
    component: "AreaChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "Mi",
    description: "Requested memory (MiB) for the selected workload over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.workload.memory.requests' AND workload_name = {{workload}}",
        legendFormat: "{{workload_name}}",
        seriesKey: "workload_name",
      },
    ],
    view: "monitoring/kubernetes/resource-topology-components/ResourceDetailDrawer.vue",
    position: "resource-detail-trends",
    toggleable: false,
  },
  {
    graphId: "K8S10332",
    module: "K8S",
    title: "Workload Pod Count",
    component: "AreaChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "pods",
    description: "Scheduled pod count for the selected workload over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.workload.pods.scheduled' AND workload_name = {{workload}}",
        legendFormat: "{{workload_name}}",
        seriesKey: "workload_name",
      },
    ],
    view: "monitoring/kubernetes/resource-topology-components/ResourceDetailDrawer.vue",
    position: "resource-detail-trends",
    toggleable: false,
  },
  {
    graphId: "K8S10333",
    module: "K8S",
    title: "Workload Utilization",
    component: "AreaChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "percent",
    description: "Resource utilization % for the selected workload over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.workload.utilization' AND workload_name = {{workload}}",
        legendFormat: "{{workload_name}}",
        seriesKey: "workload_name",
      },
    ],
    view: "monitoring/kubernetes/resource-topology-components/ResourceDetailDrawer.vue",
    position: "resource-detail-trends",
    toggleable: false,
  },
];
