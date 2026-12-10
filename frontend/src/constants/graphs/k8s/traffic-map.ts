import type { GraphDefinition } from "../types";

export const K8S_TRAFFIC_MAP_GRAPHS: GraphDefinition[] = [
  {
    graphId: "K8S10138",
    module: "K8S",
    title: "Request Rate by Service",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "req/s",
    description:
      "Top service-pair flows ranked by current request rate, tinted by flow health.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.service.request_rate' AND cluster = $clusterId",
        legendFormat: "{{src}}→{{dst}}",
        seriesKey: "flow",
      },
    ],
    view: "monitoring/kubernetes/service-traffic-map.vue",
    position: "service-traffic-request-rate",
    toggleable: false,
  },
];
