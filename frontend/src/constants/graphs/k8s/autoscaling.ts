import type { GraphDefinition } from "../types";

export const K8S_AUTOSCALING_GRAPHS: GraphDefinition[] = [
  {
    graphId: "K8S10053",
    module: "K8S",
    title: "HPA Current vs Desired Replicas",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description:
      "Current and desired replica counts per HorizontalPodAutoscaler",
    dataSource: "hpaTimeSeries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "k8s.hpa.replicas.current",
        legendFormat: "HPA Current vs Desired Replicas",
        seriesKey: "__name__",
      },
    ],
    view: "monitoring/kubernetes/overview-components/KubernetesSection.vue",
    position: "k8s-hpa-replicas",
    toggleable: true,
  },
  {
    graphId: "K8S10054",
    module: "K8S",
    title: "HPA Min / Max Bounds",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Minimum and maximum replica bounds configured on each HPA",
    dataSource: "hpaTimeSeries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "k8s.hpa.replicas.min",
        legendFormat: "HPA Min / Max Bounds",
        seriesKey: "__name__",
      },
    ],
    view: "monitoring/kubernetes/overview-components/KubernetesSection.vue",
    position: "k8s-hpa-bounds",
    toggleable: true,
  },
  {
    graphId: "K8S10055",
    module: "K8S",
    title: "HPA Scaling Conditions",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description:
      "AbleToScale / ScalingActive / ScalingLimited condition status per HPA",
    dataSource: "hpaTimeSeries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "k8s.hpa.condition",
        legendFormat: "HPA Scaling Conditions",
        seriesKey: "__name__",
      },
    ],
    view: "monitoring/kubernetes/overview-components/KubernetesSection.vue",
    position: "k8s-hpa-conditions",
    toggleable: true,
  },
  // ── PDB (K8S10056-K8S10060) ─────────────────────────────────────────────────
  {
    graphId: "K8S10056",
    module: "K8S",
    title: "PDB Disruptions Allowed",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description:
      "Number of simultaneous pod disruptions currently allowed by each PDB",
    dataSource: "pdbTimeSeries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "k8s.pdb.disruptions_allowed",
        legendFormat: "PDB Disruptions Allowed",
        seriesKey: "__name__",
      },
    ],
    view: "monitoring/kubernetes/overview-components/KubernetesSection.vue",
    position: "k8s-pdb-disruptions",
    toggleable: true,
  },
  {
    graphId: "K8S10057",
    module: "K8S",
    title: "PDB Healthy Pods",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Current healthy pods vs desired healthy threshold per PDB",
    dataSource: "pdbTimeSeries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "k8s.pdb.pods.current_healthy",
        legendFormat: "PDB Healthy Pods",
        seriesKey: "__name__",
      },
    ],
    view: "monitoring/kubernetes/overview-components/KubernetesSection.vue",
    position: "k8s-pdb-healthy",
    toggleable: true,
  },
  {
    graphId: "K8S10058",
    module: "K8S",
    title: "Memory Working Set by Pod",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "MiB",
    description:
      "Active memory working set (MiB) for top 10 pods — from Kubelet /stats/summary",
    dataSource: "memoryWorkingSetByPod",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "k8s.pod.container.memory_working_set",
        legendFormat: "Memory Working Set by Pod",
        seriesKey: "__name__",
      },
    ],
    view: "monitoring/kubernetes/pods-components/ResourcesSection.vue",
    position: "pod-memory-working-set",
    toggleable: true,
  },
  {
    "graphId": "K8S10140",
    "module": "K8S",
    "title": "Replica Count History",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "Replica Count History",
    "dataSource": "scalingHistory",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "Derived client-side (synthetic) from autoscaler state — no backend time-series metric"
      }
    ],
    "view": "monitoring/kubernetes/hpa-vpa.vue",
    "position": "hpa-replica-history",
    "toggleable": true
  },
  {
    graphId: "K8S10140",
    module: "K8S",
    title: "HPA/VPA Replica History",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "HPA/VPA — replica history over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_deployment_status_replicas{}) by (horizontalpodautoscaler)",
        legendFormat: "{{horizontalpodautoscaler}}",
        seriesKey: "horizontalpodautoscaler",
      },
    ],
    view: "monitoring/kubernetes/hpa-vpa.vue",
    position: "autoscaling-replicaHistory",
    toggleable: true,
  },

];
