export * from "./RegisterCluster.handler";
export * from "./AgentRegisterCluster.handler";
export * from "./UpdateCluster.handler";
export * from "./DeregisterCluster.handler";
export * from "./GetCluster.handler";
export * from "./ListClusters.handler";
export * from "./ListNodes.handler";
export * from "./ListNamespaces.handler";
export * from "./ListPods.handler";
export * from "./ListDeployments.handler";
export * from "./GetDeployment.handler";
export * from "./SyncDeployment.handler";
export * from "./SyncClusterState.handler";
export * from "./GetKubernetesStats.handler";
export * from "./GetKubernetesOverview.handler";
export * from "./GetK8sNodeMetrics.handler";
export * from "./GetResourceTopologyTrends.handler";
export * from "./GetPodLogs.handler";
export * from "./GetApiServerMetrics.handler";
export * from "./GetCoreDnsMetrics.handler";
export * from "./GetPVMetrics.handler";
export * from "./BindApiKeyToCluster.handler";
export * from "./ListServices.handler";
export * from "./ListIngresses.handler";
export * from "./ListGateways.handler";
export * from "./ListHttpRoutes.handler";
export * from "./GetPodDetail.handler";
export * from "./GetNodeDetail.handler";

import { RegisterClusterHandler } from "./RegisterCluster.handler";
import { AgentRegisterClusterHandler } from "./AgentRegisterCluster.handler";
import { UpdateClusterHandler } from "./UpdateCluster.handler";
import { DeregisterClusterHandler } from "./DeregisterCluster.handler";
import { GetClusterHandler } from "./GetCluster.handler";
import { ListClustersHandler } from "./ListClusters.handler";
import { ListNodesHandler } from "./ListNodes.handler";
import { ListNamespacesHandler } from "./ListNamespaces.handler";
import { ListPodsHandler } from "./ListPods.handler";
import { ListDeploymentsHandler } from "./ListDeployments.handler";
import { GetDeploymentHandler } from "./GetDeployment.handler";
import { SyncDeploymentHandler } from "./SyncDeployment.handler";
import { SyncClusterStateHandler } from "./SyncClusterState.handler";
import { GetKubernetesStatsHandler } from "./GetKubernetesStats.handler";
import { GetKubernetesOverviewHandler } from "./GetKubernetesOverview.handler";
import { GetK8sNodeMetricsHandler } from "./GetK8sNodeMetrics.handler";
import { GetResourceTopologyTrendsHandler } from "./GetResourceTopologyTrends.handler";
import { GetPodLogsHandler } from "./GetPodLogs.handler";
import { GetApiServerMetricsHandler } from "./GetApiServerMetrics.handler";
import { GetCoreDnsMetricsHandler } from "./GetCoreDnsMetrics.handler";
import { GetPVMetricsHandler } from "./GetPVMetrics.handler";
import { BindApiKeyToClusterHandler } from "./BindApiKeyToCluster.handler";
import { ListServicesHandler } from "./ListServices.handler";
import { ListIngressesHandler } from "./ListIngresses.handler";
import { ListGatewaysHandler } from "./ListGateways.handler";
import { ListHttpRoutesHandler } from "./ListHttpRoutes.handler";
import { GetPodDetailHandler } from "./GetPodDetail.handler";
import { GetNodeDetailHandler } from "./GetNodeDetail.handler";

export const KubernetesCommandHandlers = [
  RegisterClusterHandler,
  AgentRegisterClusterHandler,
  UpdateClusterHandler,
  DeregisterClusterHandler,
  SyncDeploymentHandler,
  SyncClusterStateHandler,
  BindApiKeyToClusterHandler,
];

export const KubernetesQueryHandlers = [
  GetClusterHandler,
  ListClustersHandler,
  ListNodesHandler,
  ListNamespacesHandler,
  ListPodsHandler,
  ListDeploymentsHandler,
  GetDeploymentHandler,
  GetKubernetesStatsHandler,
  GetKubernetesOverviewHandler,
  GetK8sNodeMetricsHandler,
  GetResourceTopologyTrendsHandler,
  GetPodLogsHandler,
  GetApiServerMetricsHandler,
  GetCoreDnsMetricsHandler,
  GetPVMetricsHandler,
  ListServicesHandler,
  ListIngressesHandler,
  ListGatewaysHandler,
  ListHttpRoutesHandler,
  GetPodDetailHandler,
  GetNodeDetailHandler,
];
