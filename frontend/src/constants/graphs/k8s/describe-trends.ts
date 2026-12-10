import type { GraphDefinition } from "../types";

export const K8S_DESCRIBE_TREND_GRAPHS: GraphDefinition[] = [
  {
    graphId: "K8S10250",
    module: "K8S",
    title: "Pod CPU Usage (Describe)",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "mC",
    description: "Per-pod CPU usage trend for the selected pod in the Describe drawer",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.cpu.usage' AND pod_name = $podName",
        legendFormat: "{{pod_name}}",
        seriesKey: "pod_name",
      },
    ],
    view: "components/kubernetes/PodDescribeDrawer.vue",
    position: "pod-describe-trend-cpu",
    toggleable: false,
  },
  {
    graphId: "K8S10251",
    module: "K8S",
    title: "Pod Memory Usage (Describe)",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "MiB",
    description: "Per-pod memory usage trend for the selected pod in the Describe drawer",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.memory.usage' AND pod_name = $podName",
        legendFormat: "{{pod_name}}",
        seriesKey: "pod_name",
      },
    ],
    view: "components/kubernetes/PodDescribeDrawer.vue",
    position: "pod-describe-trend-memory",
    toggleable: false,
  },
  {
    graphId: "K8S10252",
    module: "K8S",
    title: "Pod Memory Working Set (Describe)",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "MiB",
    description: "Per-pod working-set memory trend for the selected pod in the Describe drawer",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.memory.working_set' AND pod_name = $podName",
        legendFormat: "{{pod_name}}",
        seriesKey: "pod_name",
      },
    ],
    view: "components/kubernetes/PodDescribeDrawer.vue",
    position: "pod-describe-trend-memws",
    toggleable: false,
  },
  {
    graphId: "K8S10253",
    module: "K8S",
    title: "Pod CPU Throttled (Describe)",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "%",
    description: "Per-pod CPU throttling trend for the selected pod in the Describe drawer",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.cpu.throttled' AND pod_name = $podName",
        legendFormat: "{{pod_name}}",
        seriesKey: "pod_name",
      },
    ],
    view: "components/kubernetes/PodDescribeDrawer.vue",
    position: "pod-describe-trend-throttled",
    toggleable: false,
  },
  // ── Describe drawers: Node Trends (2x2 mini charts) ────────────────────────
  {
    graphId: "K8S10254",
    module: "K8S",
    title: "Node CPU Usage (Describe)",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "%",
    description: "Per-node CPU usage trend for the selected node in the Describe drawer",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.node.cpu.usage' AND node_name = $nodeName",
        legendFormat: "{{node_name}}",
        seriesKey: "node_name",
      },
    ],
    view: "components/kubernetes/NodeDescribeDrawer.vue",
    position: "node-describe-trend-cpu",
    toggleable: false,
  },
  {
    graphId: "K8S10255",
    module: "K8S",
    title: "Node Memory Usage (Describe)",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "%",
    description: "Per-node memory usage trend for the selected node in the Describe drawer",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.node.memory.usage' AND node_name = $nodeName",
        legendFormat: "{{node_name}}",
        seriesKey: "node_name",
      },
    ],
    view: "components/kubernetes/NodeDescribeDrawer.vue",
    position: "node-describe-trend-memory",
    toggleable: false,
  },
  {
    graphId: "K8S10256",
    module: "K8S",
    title: "Node Disk Usage (Describe)",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "%",
    description: "Per-node disk usage trend for the selected node in the Describe drawer",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.node.filesystem.usage' AND node_name = $nodeName",
        legendFormat: "{{node_name}}",
        seriesKey: "node_name",
      },
    ],
    view: "components/kubernetes/NodeDescribeDrawer.vue",
    position: "node-describe-trend-disk",
    toggleable: false,
  },
  {
    graphId: "K8S10257",
    module: "K8S",
    title: "Node Network I/O (Describe)",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "B/s",
    description: "Per-node network throughput trend for the selected node in the Describe drawer",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.node.network.io' AND node_name = $nodeName",
        legendFormat: "{{node_name}}",
        seriesKey: "node_name",
      },
    ],
    view: "components/kubernetes/NodeDescribeDrawer.vue",
    position: "node-describe-trend-network",
    toggleable: false,
  },
  // ── Describe drawers: Service Trends (2x2 mini charts) ─────────────────────
  {
    graphId: "K8S10258",
    module: "K8S",
    title: "Service Network In (Describe)",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "B/s",
    description: "Inbound network traffic trend for the selected service in the Describe drawer",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.namespace.network.rx' AND namespace = $namespace",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "components/kubernetes/ServiceDescribeDrawer.vue",
    position: "service-describe-trend-netin",
    toggleable: false,
  },
  {
    graphId: "K8S10259",
    module: "K8S",
    title: "Service Network Out (Describe)",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "B/s",
    description: "Outbound network traffic trend for the selected service in the Describe drawer",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.namespace.network.tx' AND namespace = $namespace",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "components/kubernetes/ServiceDescribeDrawer.vue",
    position: "service-describe-trend-netout",
    toggleable: false,
  },
  {
    graphId: "K8S10260",
    module: "K8S",
    title: "Service Namespace Traffic (Describe)",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "B/s",
    description: "Namespace network traffic trend for the selected service in the Describe drawer",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.namespace.network.io' AND namespace = $namespace",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "components/kubernetes/ServiceDescribeDrawer.vue",
    position: "service-describe-trend-nstraffic",
    toggleable: false,
  },
  {
    graphId: "K8S10261",
    module: "K8S",
    title: "Service Instance Traffic (Describe)",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "B/s",
    description: "Per-instance network traffic trend for the selected service in the Describe drawer",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.instance.network.io' AND namespace = $namespace",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "components/kubernetes/ServiceDescribeDrawer.vue",
    position: "service-describe-trend-insttraffic",
    toggleable: false,
  },

  // ── Compact 4-chart 2×2 quick-drawer trends (K8S103##) ──────────────────────
  {
    graphId: "K8S10301",
    module: "K8S",
    title: "Pod Memory Working Set Trend",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "MiB",
    description: "Working-set memory over time for the selected pod",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.memory.working_set' AND pod_name = $podName",
        legendFormat: "{{pod_name}}",
        seriesKey: "pod_name",
      },
    ],
    view: "monitoring/kubernetes/pods-components/PodDetailDrawer.vue",
    position: "pod-detail-trend-memworkingset",
    toggleable: false,
  },
  {
    graphId: "K8S10302",
    module: "K8S",
    title: "Pod CPU Throttled Trend",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "%",
    description: "CPU throttled percentage over time for the selected pod",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.cpu.throttled' AND pod_name = $podName",
        legendFormat: "{{pod_name}}",
        seriesKey: "pod_name",
      },
    ],
    view: "monitoring/kubernetes/pods-components/PodDetailDrawer.vue",
    position: "pod-detail-trend-cputhrottled",
    toggleable: false,
  },
  {
    graphId: "K8S10303",
    module: "K8S",
    title: "Namespace Memory Usage Trend",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "MiB",
    description: "Memory usage over time for the selected namespace",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.namespace.memory.usage' AND namespace = $namespace",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/NamespaceDetailDrawer.vue",
    position: "namespace-detail-trend-memory",
    toggleable: false,
  },
  {
    graphId: "K8S10304",
    module: "K8S",
    title: "Namespace Network Trend",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "B/s",
    description: "Network throughput over time for the selected namespace",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.namespace.network.io' AND namespace = $namespace",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/NamespaceDetailDrawer.vue",
    position: "namespace-detail-trend-network",
    toggleable: false,
  },
  {
    graphId: "K8S10305",
    module: "K8S",
    title: "Deployment Available Replicas Trend",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description: "Available replicas over time for the selected deployment",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.deployment.replicas.available' AND deployment = $deployment",
        legendFormat: "{{deployment}}",
        seriesKey: "deployment",
      },
    ],
    view: "monitoring/kubernetes/deployment-components/DeploymentDetailDrawer.vue",
    position: "deployment-detail-trend-available",
    toggleable: false,
  },
  {
    graphId: "K8S10306",
    module: "K8S",
    title: "Deployment Updated Replicas Trend",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description: "Updated replicas over time for the selected deployment",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.deployment.replicas.updated' AND deployment = $deployment",
        legendFormat: "{{deployment}}",
        seriesKey: "deployment",
      },
    ],
    view: "monitoring/kubernetes/deployment-components/DeploymentDetailDrawer.vue",
    position: "deployment-detail-trend-updated",
    toggleable: false,
  },
  {
    graphId: "K8S10307",
    module: "K8S",
    title: "Deployment Unavailable Replicas Trend",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description: "Unavailable replicas over time for the selected deployment",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.deployment.replicas.unavailable' AND deployment = $deployment",
        legendFormat: "{{deployment}}",
        seriesKey: "deployment",
      },
    ],
    view: "monitoring/kubernetes/deployment-components/DeploymentDetailDrawer.vue",
    position: "deployment-detail-trend-unavailable",
    toggleable: false,
  },
  {
    graphId: "K8S10308",
    module: "K8S",
    title: "Service Network In Trend",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "B/s",
    description: "Inbound (Rx) network throughput over time for the selected service's namespace",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.namespace.network.rx' AND namespace = $namespace",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/services-components/ServiceDetailDrawer.vue",
    position: "service-detail-trend-networkin",
    toggleable: false,
  },
  {
    graphId: "K8S10309",
    module: "K8S",
    title: "Service Network Out Trend",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "B/s",
    description: "Outbound (Tx) network throughput over time for the selected service's namespace",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.namespace.network.tx' AND namespace = $namespace",
        legendFormat: "{{namespace}}",
        seriesKey: "namespace",
      },
    ],
    view: "monitoring/kubernetes/services-components/ServiceDetailDrawer.vue",
    position: "service-detail-trend-networkout",
    toggleable: false,
  },
  {
    graphId: "K8S10123",
    module: "K8S",
    title: "Cluster Event Rate",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description:
      "Kubernetes cluster event rate over time, bucketed per minute and split by severity (warning / error / normal). Sourced from the merged kubernetes_events + logs stream.",
    dataSource: "kubernetes_events",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH kubernetes_events WHERE cluster_id = $clusterId AND type = 'Warning' AND namespace IN ($namespaces) | rate(1m)",
        legendFormat: "Warning",
        seriesKey: "warning",
      },
      {
        dialect: "tfql",
        expression:
          "FETCH kubernetes_events WHERE cluster_id = $clusterId AND type = 'Warning' AND reason IN ('Failed','FailedScheduling','BackOff','Unhealthy','OOMKilling') AND namespace IN ($namespaces) | rate(1m)",
        legendFormat: "Error",
        seriesKey: "error",
      },
      {
        dialect: "tfql",
        expression:
          "FETCH kubernetes_events WHERE cluster_id = $clusterId AND type = 'Normal' AND namespace IN ($namespaces) | rate(1m)",
        legendFormat: "Normal",
        seriesKey: "normal",
      },
    ],
    view: "monitoring/kubernetes/cluster-events.vue",
    position: "cluster-events-rate",
    toggleable: false,
  },

  // ┌──────────────────────────────────────────────────────────────────────────
  // │ DETAIL-DRAWER TREND CHARTS (Resource Usage Trends standard — AGT10013)
  // └──────────────────────────────────────────────────────────────────────────
  {
    graphId: "K8S10100",
    module: "K8S",
    title: "Cluster CPU Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "percent",
    description:
      "CPU usage trend across the selected cluster's nodes, resolved from the shared K8s store by cluster name/id.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.node.cpu.usage' AND cluster = $clusterName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/clusters-components/ClusterDetailDrawer.vue",
    position: "cluster-detail-cpu",
    toggleable: false,
  },
  {
    graphId: "K8S10101",
    module: "K8S",
    title: "Cluster Memory Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "percent",
    description:
      "Memory usage trend across the selected cluster's nodes, resolved from the shared K8s store by cluster name/id.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.node.memory.usage' AND cluster = $clusterName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/clusters-components/ClusterDetailDrawer.vue",
    position: "cluster-detail-memory",
    toggleable: false,
  },
  {
    graphId: "K8S10102",
    module: "K8S",
    title: "Cluster Network Traffic",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes/sec",
    description:
      "Network throughput trend across the selected cluster's nodes, resolved from the shared K8s store by cluster name/id.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.node.network.io' AND cluster = $clusterName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/clusters-components/ClusterDetailDrawer.vue",
    position: "cluster-detail-network",
    toggleable: false,
  },
  {
    graphId: "K8S10103",
    module: "K8S",
    title: "Cluster Disk Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "percent",
    description:
      "Disk usage trend across the selected cluster's nodes, resolved from the shared K8s store by cluster name/id.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.node.filesystem.usage' AND cluster = $clusterName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/clusters-components/ClusterDetailDrawer.vue",
    position: "cluster-detail-disk",
    toggleable: false,
  },
  {
    graphId: "K8S10108",
    module: "K8S",
    title: "Deployment Desired Replicas",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description:
      "Desired replica count trend for the selected deployment, resolved from the shared K8s store by workload name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.deployment.replicas.desired' AND deployment = $deploymentName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/deployment-components/DeploymentDetailDrawer.vue",
    position: "deployment-detail-desired",
    toggleable: false,
  },
  {
    graphId: "K8S10118",
    module: "K8S",
    title: "Pod CPU Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "millicores",
    description:
      "CPU usage trend for the selected pod, resolved from the shared K8s store by pod name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.cpu.usage' AND pod = $podName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/pods-components/PodDetailDrawer.vue",
    position: "pod-detail-cpu",
    toggleable: false,
  },
  {
    graphId: "K8S10119",
    module: "K8S",
    title: "Pod Memory Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description:
      "Memory usage trend for the selected pod, resolved from the shared K8s store by pod name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.memory.usage' AND pod = $podName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/pods-components/PodDetailDrawer.vue",
    position: "pod-detail-memory",
    toggleable: false,
  },
  {
    graphId: "K8S10120",
    module: "K8S",
    title: "Ingress Request Traffic",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "req/sec",
    description:
      "Request traffic trend for the selected ingress, resolved from the shared K8s store by ingress name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.ingress.requests' AND ingress = $ingressName | rate(1m)",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/ingress-components/IngressDetailDrawer.vue",
    position: "ingress-detail-traffic",
    toggleable: false,
  },
  {
    graphId: "K8S10131",
    module: "K8S",
    title: "Namespace CPU Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "millicores",
    description:
      "CPU usage trend aggregated across the selected namespace, resolved from the shared K8s store by namespace name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.namespace.cpu.usage' AND namespace = $namespaceName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/NamespaceDetailDrawer.vue",
    position: "namespace-detail-cpu",
    toggleable: false,
  },
  {
    graphId: "K8S10132",
    module: "K8S",
    title: "Namespace Pod Count",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description:
      "Pod count trend for the selected namespace, resolved from the shared K8s store by namespace name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.namespace.pod.count' AND namespace = $namespaceName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/namespace-components/NamespaceDetailDrawer.vue",
    position: "namespace-detail-podcount",
    toggleable: false,
  },
  {
    graphId: "K8S10133",
    module: "K8S",
    title: "Service Namespace Traffic",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes/sec",
    description:
      "Namespace-scoped traffic trend for the selected service, resolved from the shared K8s store by service name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.service.namespace.traffic' AND service = $serviceName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/services-components/ServiceDetailDrawer.vue",
    position: "service-detail-nstraffic",
    toggleable: false,
  },
  {
    graphId: "K8S10134",
    module: "K8S",
    title: "Service Instance Traffic",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes/sec",
    description:
      "Per-instance network traffic trend for the selected service, resolved from the shared K8s store by service name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.service.instance.traffic' AND service = $serviceName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/services-components/ServiceDetailDrawer.vue",
    position: "service-detail-instancetraffic",
    toggleable: false,
  },
  {
    graphId: "K8S10137",
    module: "K8S",
    title: "Endpoint Readiness",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description:
      "Ready vs not-ready address count trend for the selected endpoints object, resolved from the shared K8s store by endpoints name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.endpoints.ready' AND endpoints = $endpointsName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/endpoints-components/EndpointsDetailDrawer.vue",
    position: "endpoints-detail-readiness",
    toggleable: false,
  },
  {
    graphId: "K8S10139",
    module: "K8S",
    title: "HPA Replica Overview",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "count",
    description:
      "Min / desired / max replica overview for the selected HPA, resolved from the shared K8s store by HPA name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.hpa.replicas' AND hpa = $hpaName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/hpa-vpa-components/HpaVpaDetailDrawer.vue",
    position: "hpa-detail-replicas",
    toggleable: false,
  },
  {
    graphId: "K8S10143",
    module: "K8S",
    title: "VPA CPU Recommendation",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "millicores",
    description:
      "Lower / target / upper CPU recommendation (millicores) for the selected VPA, resolved from the shared K8s store by VPA name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.vpa.cpu.recommendation' AND vpa = $vpaName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/hpa-vpa-components/VpaDetailDrawer.vue",
    position: "vpa-detail-cpu-recommendation",
    toggleable: false,
  },
  {
    graphId: "K8S10145",
    module: "K8S",
    title: "PV Usage by Namespace",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "percent",
    description:
      "Persistent-volume usage trend by namespace for the selected PV, resolved from the shared K8s store by volume name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pv.usage' AND volume = $volumeName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/pv-components/PvDetailDrawer.vue",
    position: "pv-detail-usage-ns",
    toggleable: false,
  },
  {
    graphId: "K8S10146",
    module: "K8S",
    title: "PV Capacity by Storage Class",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description:
      "Persistent-volume capacity trend by storage class for the selected PV, resolved from the shared K8s store by volume name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pv.capacity' AND volume = $volumeName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/pv-components/PvDetailDrawer.vue",
    position: "pv-detail-capacity-class",
    toggleable: false,
  },
  {
    graphId: "K8S10147",
    module: "K8S",
    title: "PV Capacity Trend",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description:
      "Capacity mini-trend for the selected persistent volume, resolved from the shared K8s store by volume name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pv.capacity.total' AND volume = $volumeName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/pv-components/PvDetailDrawer.vue",
    position: "pv-detail-capacity-mini",
    toggleable: false,
  },
  {
    graphId: "K8S10148",
    module: "K8S",
    title: "PV Inodes Trend",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description:
      "Inode usage mini-trend for the selected persistent volume, resolved from the shared K8s store by volume name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pv.inodes.used' AND volume = $volumeName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/pv-components/PvDetailDrawer.vue",
    position: "pv-detail-inodes-mini",
    toggleable: false,
  },
  {
    graphId: "K8S10149",
    module: "K8S",
    title: "PV Available Trend",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description:
      "Available-space mini-trend for the selected persistent volume, resolved from the shared K8s store by volume name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pv.available' AND volume = $volumeName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/pv-components/PvDetailDrawer.vue",
    position: "pv-detail-available-mini",
    toggleable: false,
  },
  {
    graphId: "K8S10340",
    module: "K8S",
    title: "PV Used Trend",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description:
      "Used-space mini-trend for the selected persistent volume (capacity − available), resolved from the shared K8s store by volume name.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pv.used' AND volume = $volumeName",
        legendFormat: "{{name}}",
        seriesKey: "name",
      },
    ],
    view: "monitoring/kubernetes/pv-components/PvDetailDrawer.vue",
    position: "pv-detail-used-mini",
    toggleable: false,
  },
];
