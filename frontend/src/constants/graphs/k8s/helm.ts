import type { GraphDefinition } from "../types";

export const K8S_HELM_GRAPHS: GraphDefinition[] = [
  {
    graphId: "K8S10205",
    module: "K8S",
    title: "Helm Release History",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description:
      "Cumulative Helm release count by status (deployed / failed / pending) over time, derived from the k8s_helm_releases table's last-updated timestamps.",
    dataSource: "k8s_helm_releases",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH k8s_helm_releases WHERE cluster_id = $clusterId | STATS count() BY status, bin(updated_at, 1h)",
        legendFormat: "{{status}}",
        seriesKey: "status",
      },
    ],
    view: "monitoring/kubernetes/helm-releases.vue",
    position: "helm-release-history",
    toggleable: false,
  },
];
