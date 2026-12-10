import type { GraphDefinition } from "../types";

export const K8S_OVERVIEW_GRAPHS: GraphDefinition[] = [
  {
    "graphId": "K8S10169",
    "module": "K8S",
    "title": "Cluster CPU Utilization",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "%",
    "description": "Cluster CPU Utilization",
    "dataSource": "clusterCpuUtilization",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.node.cpu.usage{} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/ResourcesSection.vue",
    "position": "overview-resources-cpu",
    "toggleable": true
  },
  {
    "graphId": "K8S10170",
    "module": "K8S",
    "title": "Cluster Memory Utilization",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "%",
    "description": "Cluster Memory Utilization",
    "dataSource": "clusterMemoryUtilization",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.node.memory.usage{} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/ResourcesSection.vue",
    "position": "overview-resources-mem",
    "toggleable": true
  },
  {
    "graphId": "K8S10171",
    "module": "K8S",
    "title": "CPU Utilization by Namespace",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "%",
    "description": "CPU Utilization by Namespace",
    "dataSource": "cpuByNamespace",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.pod.container.cpu_usage{} by (namespace)",
        "legendFormat": "{{namespace}}",
        "seriesKey": "namespace"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/ResourcesSection.vue",
    "position": "overview-resources-cpu-ns",
    "toggleable": true
  },
  {
    "graphId": "K8S10172",
    "module": "K8S",
    "title": "Memory Utilization by Namespace",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "%",
    "description": "Memory Utilization by Namespace",
    "dataSource": "memoryByNamespace",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.pod.container.memory_usage{} by (namespace)",
        "legendFormat": "{{namespace}}",
        "seriesKey": "namespace"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/ResourcesSection.vue",
    "position": "overview-resources-mem-ns",
    "toggleable": true
  },
  {
    "graphId": "K8S10173",
    "module": "K8S",
    "title": "CPU Utilization by Instance",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "%",
    "description": "CPU Utilization by Instance",
    "dataSource": "cpuByInstance",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.node.cpu.usage{} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/ResourcesSection.vue",
    "position": "overview-resources-cpu-inst",
    "toggleable": true
  },
  {
    "graphId": "K8S10174",
    "module": "K8S",
    "title": "Memory Utilization by Instance",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "%",
    "description": "Memory Utilization by Instance",
    "dataSource": "memoryByInstance",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.node.memory.usage{} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/ResourcesSection.vue",
    "position": "overview-resources-mem-inst",
    "toggleable": true
  },
  {
    "graphId": "K8S10175",
    "module": "K8S",
    "title": "CPU Throttled seconds by Namespace",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "seconds",
    "description": "CPU Throttled seconds by Namespace",
    "dataSource": "cpuThrottledByNamespace",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "sum(k8s.pod.container.cpu_throttled{}) by (namespace)",
        "legendFormat": "{{namespace}}",
        "seriesKey": "namespace"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/ResourcesSection.vue",
    "position": "overview-resources-throttle-ns",
    "toggleable": true
  },
  {
    "graphId": "K8S10176",
    "module": "K8S",
    "title": "CPU Core Throttled by Instance",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "cores",
    "description": "CPU Core Throttled by Instance",
    "dataSource": "cpuThrottledByInstance",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "sum(k8s.pod.container.cpu_throttled{}) by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/ResourcesSection.vue",
    "position": "overview-resources-throttle-inst",
    "toggleable": true
  },
  {
    "graphId": "K8S10177",
    "module": "K8S",
    "title": "HPA Current vs Desired Replicas",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "HPA Current vs Desired Replicas",
    "dataSource": "hpaTimeSeries",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.hpa.replicas.current",
        "legendFormat": "HPA Current vs Desired Replicas",
        "seriesKey": "__name__"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/ScalingSection.vue",
    "position": "overview-scaling-hpa",
    "toggleable": true
  },
  {
    "graphId": "K8S10178",
    "module": "K8S",
    "title": "HPA Min / Max Bounds",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "HPA Min / Max Bounds",
    "dataSource": "hpaMinMaxTimeSeries",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.hpa.replicas.min",
        "legendFormat": "HPA Min / Max Bounds",
        "seriesKey": "__name__"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/ScalingSection.vue",
    "position": "overview-scaling-hpa-bounds",
    "toggleable": true
  },
  {
    "graphId": "K8S10179",
    "module": "K8S",
    "title": "HPA Scaling Conditions",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "HPA Scaling Conditions",
    "dataSource": "hpaConditionTimeSeries",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.hpa.condition",
        "legendFormat": "HPA Scaling Conditions",
        "seriesKey": "__name__"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/ScalingSection.vue",
    "position": "overview-scaling-hpa-cond",
    "toggleable": true
  },
  {
    "graphId": "K8S10180",
    "module": "K8S",
    "title": "PDB Disruptions Allowed",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "PDB Disruptions Allowed",
    "dataSource": "pdbTimeSeries",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.pdb.disruptions_allowed",
        "legendFormat": "PDB Disruptions Allowed",
        "seriesKey": "__name__"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/ScalingSection.vue",
    "position": "overview-scaling-pdb-disrupt",
    "toggleable": true
  },
  {
    "graphId": "K8S10181",
    "module": "K8S",
    "title": "PDB Healthy Pods",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "PDB Healthy Pods",
    "dataSource": "pdbTimeSeries",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.pdb.pods.current_healthy",
        "legendFormat": "PDB Healthy Pods",
        "seriesKey": "__name__"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/ScalingSection.vue",
    "position": "overview-scaling-pdb-healthy",
    "toggleable": true
  },
  {
    "graphId": "K8S10182",
    "module": "K8S",
    "title": "Memory Working Set by Pod",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "MiB",
    "description": "Memory Working Set by Pod",
    "dataSource": "memoryWorkingSetByPod",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.pod.container.memory_working_set",
        "legendFormat": "Memory Working Set by Pod",
        "seriesKey": "__name__"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/ScalingSection.vue",
    "position": "overview-scaling-memws",
    "toggleable": true
  },
  {
    "graphId": "K8S10183",
    "module": "K8S",
    "title": "Kubernetes Resource Count",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "count",
    "description": "Kubernetes Resource Count",
    "dataSource": "resourceCountTimeSeries",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "sum(k8s.pod.count{}) by (namespace)",
        "legendFormat": "{{resource_type}}",
        "seriesKey": "resource_type"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/OverviewSection.vue",
    "position": "overview-resource-count",
    "toggleable": true
  },
  {
    "graphId": "K8S10184",
    "module": "K8S",
    "title": "Pods QoS Classes",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "count",
    "description": "Pods QoS Classes",
    "dataSource": "podsQoSData",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "sum(k8s.pod.qos_class{}) by (qos_class)",
        "legendFormat": "{{qos_class}}",
        "seriesKey": "qos_class"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/KubernetesSection.vue",
    "position": "overview-k8s-qos",
    "toggleable": true
  },
  {
    "graphId": "K8S10185",
    "module": "K8S",
    "title": "Pods Status Reason",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "count",
    "description": "Pods Status Reason",
    "dataSource": "podsStatusReason",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "sum(k8s.pod.status_reason{}) by (reason)",
        "legendFormat": "{{reason}}",
        "seriesKey": "reason"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/KubernetesSection.vue",
    "position": "overview-k8s-status-reason",
    "toggleable": true
  },
  {
    "graphId": "K8S10186",
    "module": "K8S",
    "title": "OOM Events by Namespace",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "events",
    "description": "OOM Events by Namespace",
    "dataSource": "oomEventsByNamespace",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "sum(k8s.pod.container.oom_killed{}) by (namespace)",
        "legendFormat": "{{namespace}}",
        "seriesKey": "namespace"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/KubernetesSection.vue",
    "position": "overview-k8s-oom-ns",
    "toggleable": true
  },
  {
    "graphId": "K8S10187",
    "module": "K8S",
    "title": "Container Restarts by Namespace",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "restarts",
    "description": "Container Restarts by Namespace",
    "dataSource": "containerRestarts",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "sum(k8s.pod.restart_count{}) by (namespace)",
        "legendFormat": "{{namespace}}",
        "seriesKey": "namespace"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/KubernetesSection.vue",
    "position": "overview-k8s-restarts-ns",
    "toggleable": true
  },
  {
    "graphId": "K8S10188",
    "module": "K8S",
    "title": "Global Network Utilization by Device",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "MB/s",
    "description": "Global Network Utilization by Device",
    "dataSource": "networkByDevice",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.node.network.rx_bytes{} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/NetworkSection.vue",
    "position": "overview-net-device",
    "toggleable": true
  },
  {
    "graphId": "K8S10189",
    "module": "K8S",
    "title": "Network Saturation - Packets Dropped",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "packets",
    "description": "Network Saturation - Packets Dropped",
    "dataSource": "networkPacketsDropped",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.node.network.io{} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/NetworkSection.vue",
    "position": "overview-net-saturation",
    "toggleable": true
  },
  {
    "graphId": "K8S10190",
    "module": "K8S",
    "title": "Network Received by Namespace",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "MB/s",
    "description": "Network Received by Namespace",
    "dataSource": "networkByNamespace",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.namespace.network.rx_bytes{} by (namespace)",
        "legendFormat": "{{namespace}}",
        "seriesKey": "namespace"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/NetworkSection.vue",
    "position": "overview-net-recv-ns",
    "toggleable": true
  },
  {
    "graphId": "K8S10191",
    "module": "K8S",
    "title": "Total Network Received by Instance",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "MB/s",
    "description": "Total Network Received by Instance",
    "dataSource": "networkByInstance",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.node.network.rx_bytes{} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/overview-components/NetworkSection.vue",
    "position": "overview-net-recv-inst",
    "toggleable": true
  },
  {
    graphId: "K8S10169",
    module: "K8S",
    title: "Cluster Cluster Cpu Util",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "%",
    description: "Cluster — cluster cpu util over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.cluster.cpu.utilization{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/ResourcesSection.vue",
    position: "overview-clusterCpuUtil",
    toggleable: true,
  },
  {
    graphId: "K8S10170",
    module: "K8S",
    title: "Cluster Cluster Mem Util",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "%",
    description: "Cluster — cluster mem util over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.cluster.memory.utilization{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/ResourcesSection.vue",
    position: "overview-clusterMemUtil",
    toggleable: true,
  },
  {
    graphId: "K8S10171",
    module: "K8S",
    title: "Cluster Cpu By Namespace",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "%",
    description: "Cluster — cpu by namespace over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.cluster.cpu.usage{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/ResourcesSection.vue",
    position: "overview-cpuByNamespace",
    toggleable: true,
  },
  {
    graphId: "K8S10172",
    module: "K8S",
    title: "Cluster Mem By Namespace",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "%",
    description: "Cluster — mem by namespace over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.cluster.memory.usage{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/ResourcesSection.vue",
    position: "overview-memByNamespace",
    toggleable: true,
  },
  {
    graphId: "K8S10173",
    module: "K8S",
    title: "Cluster Cpu By Instance",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "%",
    description: "Cluster — cpu by instance over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.cluster.cpu.usage{}) by (instance)",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/kubernetes/overview-components/ResourcesSection.vue",
    position: "overview-cpuByInstance",
    toggleable: true,
  },
  {
    graphId: "K8S10174",
    module: "K8S",
    title: "Cluster Mem By Instance",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "%",
    description: "Cluster — mem by instance over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.cluster.memory.usage{}) by (instance)",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/kubernetes/overview-components/ResourcesSection.vue",
    position: "overview-memByInstance",
    toggleable: true,
  },
  {
    graphId: "K8S10175",
    module: "K8S",
    title: "Cluster Cpu Throttled Ns",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "s",
    description: "Cluster — cpu throttled ns over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(container_cpu_cfs_throttled_seconds_total[5m]){}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/ResourcesSection.vue",
    position: "overview-cpuThrottledNs",
    toggleable: true,
  },
  {
    graphId: "K8S10176",
    module: "K8S",
    title: "Cluster Cpu Throttled Inst",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "cores",
    description: "Cluster — cpu throttled inst over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(container_cpu_cfs_throttled_seconds_total[5m]){}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/ResourcesSection.vue",
    position: "overview-cpuThrottledInst",
    toggleable: true,
  },
  {
    graphId: "K8S10177",
    module: "K8S",
    title: "Cluster Hpa Current Desired",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Cluster — hpa current desired over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_deployment_status_replicas{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/ScalingSection.vue",
    position: "overview-hpaCurrentDesired",
    toggleable: true,
  },
  {
    graphId: "K8S10178",
    module: "K8S",
    title: "Cluster Hpa Min Max",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Cluster — hpa min max over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_horizontalpodautoscaler_status_current_replicas{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/ScalingSection.vue",
    position: "overview-hpaMinMax",
    toggleable: true,
  },
  {
    graphId: "K8S10179",
    module: "K8S",
    title: "Cluster Hpa Conditions",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Cluster — hpa conditions over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_horizontalpodautoscaler_status_current_replicas{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/ScalingSection.vue",
    position: "overview-hpaConditions",
    toggleable: true,
  },
  {
    graphId: "K8S10180",
    module: "K8S",
    title: "Cluster Pdb Disruptions",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Cluster — pdb disruptions over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_poddisruptionbudget_status_current_healthy{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/ScalingSection.vue",
    position: "overview-pdbDisruptions",
    toggleable: true,
  },
  {
    graphId: "K8S10181",
    module: "K8S",
    title: "Cluster Pdb Healthy",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Cluster — pdb healthy over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_poddisruptionbudget_status_current_healthy{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/ScalingSection.vue",
    position: "overview-pdbHealthy",
    toggleable: true,
  },
  {
    graphId: "K8S10182",
    module: "K8S",
    title: "Cluster Mem Working Set",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "MiB",
    description: "Cluster — mem working set over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.cluster.memory.working_set{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/ScalingSection.vue",
    position: "overview-memWorkingSet",
    toggleable: true,
  },
  {
    graphId: "K8S10183",
    module: "K8S",
    title: "Cluster Resource Count Title",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Cluster — resource count title over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.resource.count{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/OverviewSection.vue",
    position: "overview-resourceCountTitle",
    toggleable: true,
  },
  {
    graphId: "K8S10184",
    module: "K8S",
    title: "Cluster Pods Qos",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Cluster — pods qos over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_pod_status_qos_class{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/KubernetesSection.vue",
    position: "overview-podsQos",
    toggleable: true,
  },
  {
    graphId: "K8S10185",
    module: "K8S",
    title: "Cluster Pods Status Reason",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Cluster — pods status reason over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_pod_status_phase{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/KubernetesSection.vue",
    position: "overview-podsStatusReason",
    toggleable: true,
  },
  {
    graphId: "K8S10186",
    module: "K8S",
    title: "Cluster Oom By Namespace",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Cluster — oom by namespace over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.pod.oom_killed.count{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/KubernetesSection.vue",
    position: "overview-oomByNamespace",
    toggleable: true,
  },
  {
    graphId: "K8S10187",
    module: "K8S",
    title: "Cluster Restarts By Namespace",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Cluster — restarts by namespace over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.pod.restart.count{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/KubernetesSection.vue",
    position: "overview-restartsByNamespace",
    toggleable: true,
  },
  {
    graphId: "K8S10188",
    module: "K8S",
    title: "Cluster Net Util By Device",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "MB/s",
    description: "Cluster — net util by device over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(container_network_transmit_bytes_total[5m]){}) by (device)",
        legendFormat: "{{device}}",
        seriesKey: "device",
      },
    ],
    view: "monitoring/kubernetes/overview-components/NetworkSection.vue",
    position: "overview-netUtilByDevice",
    toggleable: true,
  },
  {
    graphId: "K8S10189",
    module: "K8S",
    title: "Cluster Net Saturation",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Cluster — net saturation over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(container_network_transmit_bytes_total[5m]){}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/NetworkSection.vue",
    position: "overview-netSaturation",
    toggleable: true,
  },
  {
    graphId: "K8S10190",
    module: "K8S",
    title: "Cluster Net Recv By Namespace",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "MB/s",
    description: "Cluster — net recv by namespace over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(container_network_receive_bytes_total[5m]){}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/overview-components/NetworkSection.vue",
    position: "overview-netRecvByNamespace",
    toggleable: true,
  },
  {
    graphId: "K8S10191",
    module: "K8S",
    title: "Cluster Net Recv By Instance",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "MB/s",
    description: "Cluster — net recv by instance over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(container_network_receive_bytes_total[5m]){}) by (instance)",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/kubernetes/overview-components/NetworkSection.vue",
    position: "overview-netRecvByInstance",
    toggleable: true,
  },

];
