import type { GraphDefinition } from "../types";

export const K8S_DEPLOYMENT_GRAPHS: GraphDefinition[] = [
  {
    graphId: "K8S10048",
    module: "K8S",
    title: "Deployment Status over Time",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description:
      "Available, progressing, degraded, and paused deployment counts",
    dataSource: "deploymentTimeSeries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "sum(k8s.deployment.condition{}) by (condition)",
        legendFormat: "{{condition}} - {{status}}",
        seriesKey: "condition,status",
      },
    ],
    view: "monitoring/kubernetes/deployment-components/OverviewSection.vue",
    position: "deploy-overview-chart",
    toggleable: true,
  },
  {
    graphId: "K8S10049",
    module: "K8S",
    title: "Desired vs Available Replicas",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description:
      "Desired replica count compared to currently available replicas",
    dataSource: "desiredReplicas",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "k8s.deployment.replicas{}",
        legendFormat: "Desired vs Available Replicas",
        seriesKey: "__name__",
      },
    ],
    view: "monitoring/kubernetes/deployment-components/ReplicasSection.vue",
    position: "deploy-replicas-col1",
    toggleable: true,
  },
  {
    graphId: "K8S10080",
    module: "K8S",
    title: "Available Replicas",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Replicas that have passed the readiness probe",
    dataSource: "availableReplicas",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "k8s.deployment.replicas.available{}",
        legendFormat: "Available Replicas",
        seriesKey: "__name__",
      },
    ],
    view: "monitoring/kubernetes/deployment-components/ReplicasSection.vue",
    position: "deploy-replicas-col2",
    toggleable: true,
  },
  {
    graphId: "K8S10051",
    module: "K8S",
    title: "Unavailable Replicas",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Replicas that have not passed the readiness probe",
    dataSource: "unavailableReplicas",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "k8s.deployment.replicas.unavailable{}",
        legendFormat: "Unavailable Replicas",
        seriesKey: "__name__",
      },
    ],
    view: "monitoring/kubernetes/deployment-components/ReplicasSection.vue",
    position: "deploy-replicas-col3",
    toggleable: true,
  },
  {
    graphId: "K8S10052",
    module: "K8S",
    title: "Updated Replicas",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "",
    description: "Replicas successfully updated to the latest pod template",
    dataSource: "updatedReplicas",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "k8s.deployment.replicas.updated{}",
        legendFormat: "Updated Replicas",
        seriesKey: "__name__",
      },
    ],
    view: "monitoring/kubernetes/deployment-components/ReplicasSection.vue",
    position: "deploy-replicas-col4",
    toggleable: true,
  },
  {
    "graphId": "K8S10104",
    "module": "K8S",
    "title": "Desired vs Available Replicas",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "Desired vs Available Replicas",
    "dataSource": "desiredReplicas",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "k8s overview response: deploymentDesiredReplicas (kubernetesApi.getOverview)"
      }
    ],
    "view": "monitoring/kubernetes/deployment-components/ReplicasSection.vue",
    "position": "deploy-replicas-desired",
    "toggleable": true
  },
  {
    "graphId": "K8S10105",
    "module": "K8S",
    "title": "Available Replicas",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "Available Replicas",
    "dataSource": "availableReplicas",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "k8s overview response: deploymentAvailableReplicas (kubernetesApi.getOverview)"
      }
    ],
    "view": "monitoring/kubernetes/deployment-components/ReplicasSection.vue",
    "position": "deploy-replicas-avail",
    "toggleable": true
  },
  {
    "graphId": "K8S10106",
    "module": "K8S",
    "title": "Unavailable Replicas",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "Unavailable Replicas",
    "dataSource": "unavailableReplicas",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "k8s overview response: deploymentUnavailableReplicas (kubernetesApi.getOverview)"
      }
    ],
    "view": "monitoring/kubernetes/deployment-components/ReplicasSection.vue",
    "position": "deploy-replicas-unavail",
    "toggleable": true
  },
  {
    "graphId": "K8S10107",
    "module": "K8S",
    "title": "Updated Replicas",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "Updated Replicas",
    "dataSource": "updatedReplicas",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "k8s overview response: deploymentUpdatedReplicas (kubernetesApi.getOverview)"
      }
    ],
    "view": "monitoring/kubernetes/deployment-components/ReplicasSection.vue",
    "position": "deploy-replicas-updated",
    "toggleable": true
  },
  {
    graphId: "K8S10104",
    module: "K8S",
    title: "Deployment Desired Vs Avail",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Deployment — desired vs avail over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_deployment_spec_replicas{}) by (deployment)",
        legendFormat: "{{deployment}}",
        seriesKey: "deployment",
      },
    ],
    view: "monitoring/kubernetes/deployment-components/ReplicasSection.vue",
    position: "deployment-desiredVsAvail",
    toggleable: true,
  },
  {
    graphId: "K8S10105",
    module: "K8S",
    title: "Deployment Avail Replicas",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Deployment — avail replicas over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_deployment_status_replicas_available{}) by (deployment)",
        legendFormat: "{{deployment}}",
        seriesKey: "deployment",
      },
    ],
    view: "monitoring/kubernetes/deployment-components/ReplicasSection.vue",
    position: "deployment-availReplicas",
    toggleable: true,
  },
  {
    graphId: "K8S10106",
    module: "K8S",
    title: "Deployment Unavail Replicas",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Deployment — unavail replicas over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_deployment_status_replicas_unavailable{}) by (deployment)",
        legendFormat: "{{deployment}}",
        seriesKey: "deployment",
      },
    ],
    view: "monitoring/kubernetes/deployment-components/ReplicasSection.vue",
    position: "deployment-unavailReplicas",
    toggleable: true,
  },
  {
    graphId: "K8S10107",
    module: "K8S",
    title: "Deployment Updated Replicas",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "Deployment — updated replicas over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(kube_deployment_status_replicas_updated{}) by (deployment)",
        legendFormat: "{{deployment}}",
        seriesKey: "deployment",
      },
    ],
    view: "monitoring/kubernetes/deployment-components/ReplicasSection.vue",
    position: "deployment-updatedReplicas",
    toggleable: true,
  },

];
