import type { GraphDefinition } from "../types";

export const K8S_PV_GRAPHS: GraphDefinition[] = [
  {
    graphId: "K8S10043",
    module: "K8S",
    title: "PV Status over Time",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Bound, available, released, and failed PV counts over time",
    dataSource: "pvTimeSeries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.pv.phase{}) by (phase)",
        legendFormat: "{{phase}}",
        seriesKey: "phase",
      },
    ],
    view: "monitoring/kubernetes/pv-components/OverviewSection.vue",
    position: "pv-overview-chart",
    toggleable: true,
  },
  {
    graphId: "K8S10044",
    module: "K8S",
    title: "PV Count by Storage Class",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Persistent volume count per storage class",
    dataSource: "storageByClass",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.pv.info{}) by (storage_class)",
        legendFormat: "{{storageclass}}",
        seriesKey: "storageclass",
      },
    ],
    view: "monitoring/kubernetes/pv-components/StorageSection.vue",
    position: "pv-storage-col1",
    toggleable: true,
  },
  {
    graphId: "K8S10045",
    module: "K8S",
    title: "Capacity by Storage Class",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "GiB",
    description: "Total storage capacity per storage class",
    dataSource: "capacityByClass",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "k8s.pv.capacity_bytes{} by (resource_name)",
        legendFormat: "{{storageclass}}",
        seriesKey: "storageclass",
      },
    ],
    view: "monitoring/kubernetes/pv-components/StorageSection.vue",
    position: "pv-storage-col2",
    toggleable: true,
  },
  {
    graphId: "K8S10046",
    module: "K8S",
    title: "Storage Usage by Namespace",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "GiB",
    description: "PVC storage usage per namespace",
    dataSource: "usageByNamespace",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "k8s.pv.used_bytes{} by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/pv-components/StorageSection.vue",
    position: "pv-storage-col3",
    toggleable: true,
  },
  {
    graphId: "K8S10047",
    module: "K8S",
    title: "Inodes Used by Namespace",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Volume inodes usage across namespaces",
    dataSource: "inodesMetrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "k8s.pv.inodes_used{} by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/pv-components/StorageSection.vue",
    position: "pv-storage-col4",
    toggleable: true,
  },
  {
    "graphId": "K8S10144",
    "module": "K8S",
    "title": "PV Status over Time",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "count",
    "description": "PV Status over Time",
    "dataSource": "pvTimeSeries",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "k8s overview response: pvPhaseTimeSeries (kubernetesApi.getOverview)"
      }
    ],
    "view": "monitoring/kubernetes/pv-components/OverviewSection.vue",
    "position": "pv-status-panel",
    "toggleable": true
  },
  {
    "graphId": "K8S10150",
    "module": "K8S",
    "title": "Inodes Used by Namespace",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "Inodes Used by Namespace",
    "dataSource": "inodesMetrics",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "k8s overview response: pvInodesUsedByNsTimeSeries (kubernetesApi.getOverview)"
      }
    ],
    "view": "monitoring/kubernetes/pv-components/StorageSection.vue",
    "position": "pv-inodes-ns",
    "toggleable": true
  },
  {
    graphId: "K8S10144",
    module: "K8S",
    title: "PV Status Over Time",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "PV — status over time over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_pv_status_phase{}) by (persistentvolume)",
        legendFormat: "{{persistentvolume}}",
        seriesKey: "persistentvolume",
      },
    ],
    view: "monitoring/kubernetes/pv-components/OverviewSection.vue",
    position: "pv-statusOverTime",
    toggleable: true,
  },
  {
    graphId: "K8S10150",
    module: "K8S",
    title: "PV Inodes By Ns",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "PV — inodes by ns over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.volume.inodes.used{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/pv-components/StorageSection.vue",
    position: "pv-inodesByNs",
    toggleable: true,
  },

];
