import type { GraphDefinition } from "../types";

export const K8S_NETWORK_POLICY_GRAPHS: GraphDefinition[] = [
  {
    graphId: "K8S10310",
    module: "K8S",
    title: "Policy Coverage by Namespace",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "count",
    description:
      "Active vs inactive NetworkPolicies grouped by namespace — surfaces enforcement/protection gaps.",
    dataSource: "kubernetes_state",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.networkpolicy.count' GROUP BY namespace, status",
        legendFormat: "{{status}}",
        seriesKey: "status",
      },
    ],
    view: "monitoring/kubernetes/network-policy.vue",
    position: "policy-coverage-namespace",
    toggleable: false,
  },
  {
    graphId: "K8S10311",
    module: "K8S",
    title: "Policy Composition by Direction",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "count",
    description:
      "Distribution of NetworkPolicies by traffic direction controlled (ingress-only / egress-only / both).",
    dataSource: "kubernetes_state",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.networkpolicy.count' GROUP BY policy_type",
        legendFormat: "{{policy_type}}",
        seriesKey: "policy_type",
      },
    ],
    view: "monitoring/kubernetes/network-policy.vue",
    position: "policy-composition",
    toggleable: false,
  },
];
