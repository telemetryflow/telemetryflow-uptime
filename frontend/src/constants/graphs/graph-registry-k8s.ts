import type { GraphDefinition } from "./types";

import { K8S_CLUSTER_GRAPHS } from "./k8s/clusters";
import { K8S_NAMESPACE_GRAPHS } from "./k8s/namespace";
import { K8S_NODE_GRAPHS } from "./k8s/nodes";
import { K8S_POD_GRAPHS } from "./k8s/pods";
import { K8S_PV_GRAPHS } from "./k8s/persistent-volumes";
import { K8S_DEPLOYMENT_GRAPHS } from "./k8s/deployments";
import { K8S_AUTOSCALING_GRAPHS } from "./k8s/autoscaling";
import { K8S_NETWORKING_GRAPHS } from "./k8s/networking";
import { K8S_HELM_GRAPHS } from "./k8s/helm";
import { K8S_DESCRIBE_TREND_GRAPHS } from "./k8s/describe-trends";
import { K8S_RESOURCE_TOPOLOGY_GRAPHS } from "./k8s/resource-topology";
import { K8S_TRAFFIC_MAP_GRAPHS } from "./k8s/traffic-map";
import { K8S_NETWORK_POLICY_GRAPHS } from "./k8s/network-policy";
import { K8S_OVERVIEW_GRAPHS } from "./k8s/overview";
import { K8S_COREDNS_GRAPHS } from "./k8s/coredns";
import { K8S_API_SERVER_GRAPHS } from "./k8s/api-server";

/**
 * Graph Registry — KUBERNETES (K8S)
 *
 * Aggregated from per-context files under ./k8s/*.
 * Order preserved identical to the original single-array definition.
 */
export const K8S_GRAPHS: GraphDefinition[] = [
  ...K8S_CLUSTER_GRAPHS,
  ...K8S_NAMESPACE_GRAPHS,
  ...K8S_NODE_GRAPHS,
  ...K8S_POD_GRAPHS,
  ...K8S_PV_GRAPHS,
  ...K8S_DEPLOYMENT_GRAPHS,
  ...K8S_AUTOSCALING_GRAPHS,
  ...K8S_NETWORKING_GRAPHS,
  ...K8S_HELM_GRAPHS,
  ...K8S_DESCRIBE_TREND_GRAPHS,
  ...K8S_RESOURCE_TOPOLOGY_GRAPHS,
  ...K8S_TRAFFIC_MAP_GRAPHS,
  ...K8S_NETWORK_POLICY_GRAPHS,
  ...K8S_OVERVIEW_GRAPHS,
  ...K8S_COREDNS_GRAPHS,
  ...K8S_API_SERVER_GRAPHS,
];
