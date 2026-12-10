import type { GraphDefinition } from "../types";

export const K8S_NAMESPACE_GRAPHS: GraphDefinition[] = [
  {
    graphId: "K8S10018",
    module: "K8S",
    title: "Namespace Count over Time",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Active, terminating, and total namespace counts over time",
    dataSource: "namespaceTimeSeries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.namespace.phase{}) by (phase)",
        legendFormat: "{{phase}}",
        seriesKey: "phase",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/OverviewSection.vue",
    position: "ns-overview-chart",
    toggleable: true,
  },
  {
    graphId: "K8S10019",
    module: "K8S",
    title: "CPU Usage by Namespace",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "cores",
    description: "CPU utilization broken down by namespace",
    dataSource: "cpuByNamespace",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "k8s.pod.container.cpu_usage{} by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/ResourcesSection.vue",
    position: "ns-resources-col1",
    toggleable: true,
  },
  {
    graphId: "K8S10020",
    module: "K8S",
    title: "Memory Usage by Namespace",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "GiB",
    description: "Memory usage broken down by namespace",
    dataSource: "memoryByNamespace",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "k8s.pod.container.memory_usage{} by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/ResourcesSection.vue",
    position: "ns-resources-col2",
    toggleable: true,
  },
  {
    graphId: "K8S10021",
    module: "K8S",
    title: "Pods by Namespace",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Pod count per namespace over time",
    dataSource: "podsByNamespace",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.pod.count{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/ResourcesSection.vue",
    position: "ns-resources-row2",
    toggleable: true,
  },
  {
    graphId: "K8S10022",
    module: "K8S",
    title: "Deployments by Namespace",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Deployment count per namespace",
    dataSource: "deploymentsByNamespace",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.deployment.replicas{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/WorkloadsSection.vue",
    position: "ns-workloads-col1",
    toggleable: true,
  },
  {
    graphId: "K8S10023",
    module: "K8S",
    title: "Services by Namespace",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Service count per namespace",
    dataSource: "servicesByNamespace",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.service.count{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/WorkloadsSection.vue",
    position: "ns-workloads-col2",
    toggleable: true,
  },
  {
    graphId: "K8S10024",
    module: "K8S",
    title: "Ingresses by Namespace",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Ingress count per namespace",
    dataSource: "ingressByNamespace",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.ingress.count{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/WorkloadsSection.vue",
    position: "ns-workloads-col3",
    toggleable: true,
  },
  {
    "graphId": "K8S10124",
    "module": "K8S",
    "title": "CPU by Namespace",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "CPU by Namespace",
    "dataSource": "cpuByNamespace",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "k8s overview response: cpuByNamespace (kubernetesApi.getOverview)"
      }
    ],
    "view": "monitoring/kubernetes/namespace-components/ResourcesSection.vue",
    "position": "ns-res-cpu",
    "toggleable": true
  },
  {
    "graphId": "K8S10125",
    "module": "K8S",
    "title": "Memory by Namespace",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "Memory by Namespace",
    "dataSource": "memoryByNamespace",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "k8s overview response: memoryByNamespace (kubernetesApi.getOverview)"
      }
    ],
    "view": "monitoring/kubernetes/namespace-components/ResourcesSection.vue",
    "position": "ns-res-mem",
    "toggleable": true
  },
  {
    "graphId": "K8S10126",
    "module": "K8S",
    "title": "Pods by Namespace",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "count",
    "description": "Pods by Namespace",
    "dataSource": "podsByNamespace",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "k8s overview response: podsByNamespace (kubernetesApi.getOverview)"
      }
    ],
    "view": "monitoring/kubernetes/namespace-components/ResourcesSection.vue",
    "position": "ns-res-pods",
    "toggleable": true
  },
  {
    "graphId": "K8S10127",
    "module": "K8S",
    "title": "Namespace Count over Time",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "count",
    "description": "Namespace Count over Time",
    "dataSource": "namespaceTimeSeries",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "k8s overview response: resourceCountTimeSeries (kubernetesApi.getOverview)"
      }
    ],
    "view": "monitoring/kubernetes/namespace-components/OverviewSection.vue",
    "position": "ns-count-panel",
    "toggleable": true
  },
  {
    "graphId": "K8S10128",
    "module": "K8S",
    "title": "Deployments by Namespace",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "count",
    "description": "Deployments by Namespace",
    "dataSource": "deploymentsByNamespace",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "k8s overview response: deploymentsByNamespace (kubernetesApi.getOverview)"
      }
    ],
    "view": "monitoring/kubernetes/namespace-components/WorkloadsSection.vue",
    "position": "ns-wl-deploys",
    "toggleable": true
  },
  {
    "graphId": "K8S10129",
    "module": "K8S",
    "title": "Services by Namespace",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "count",
    "description": "Services by Namespace",
    "dataSource": "servicesByNamespace",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "k8s overview response: servicesByNamespace (kubernetesApi.getOverview)"
      }
    ],
    "view": "monitoring/kubernetes/namespace-components/WorkloadsSection.vue",
    "position": "ns-wl-services",
    "toggleable": true
  },
  {
    "graphId": "K8S10130",
    "module": "K8S",
    "title": "Ingresses by Namespace",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "count",
    "description": "Ingresses by Namespace",
    "dataSource": "ingressByNamespace",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "k8s overview response: ingressByNamespace (kubernetesApi.getOverview)"
      }
    ],
    "view": "monitoring/kubernetes/namespace-components/WorkloadsSection.vue",
    "position": "ns-wl-ingress",
    "toggleable": true
  },
  {
    graphId: "K8S10124",
    module: "K8S",
    title: "Namespace Cpu By Ns",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "mC",
    description: "Namespace — cpu by ns over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.namespace.cpu.usage{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/ResourcesSection.vue",
    position: "namespace-cpuByNs",
    toggleable: true,
  },
  {
    graphId: "K8S10125",
    module: "K8S",
    title: "Namespace Mem By Ns",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "MiB",
    description: "Namespace — mem by ns over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.namespace.memory.usage{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/ResourcesSection.vue",
    position: "namespace-memByNs",
    toggleable: true,
  },
  {
    graphId: "K8S10126",
    module: "K8S",
    title: "Namespace Pods By Ns",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Namespace — pods by ns over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_pod_info{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/ResourcesSection.vue",
    position: "namespace-podsByNs",
    toggleable: true,
  },
  {
    graphId: "K8S10127",
    module: "K8S",
    title: "Namespace Count Over Time",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Namespace — count over time over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.namespace.count{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/OverviewSection.vue",
    position: "namespace-countOverTime",
    toggleable: true,
  },
  {
    graphId: "K8S10128",
    module: "K8S",
    title: "Namespace Deploys By Ns",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Namespace — deploys by ns over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_deployment_labels{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/WorkloadsSection.vue",
    position: "namespace-deploysByNs",
    toggleable: true,
  },
  {
    graphId: "K8S10129",
    module: "K8S",
    title: "Namespace Svc By Ns",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Namespace — svc by ns over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_service_info{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/WorkloadsSection.vue",
    position: "namespace-svcByNs",
    toggleable: true,
  },
  {
    graphId: "K8S10130",
    module: "K8S",
    title: "Namespace Ing By Ns",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Namespace — ing by ns over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_ingress_info{}) by (namespace)",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/WorkloadsSection.vue",
    position: "namespace-ingByNs",
    toggleable: true,
  },

];
