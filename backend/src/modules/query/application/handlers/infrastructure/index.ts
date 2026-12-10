export * from "./QueryAgents.handler";
export * from "./QueryVMs.handler";
export * from "./QueryK8s.handler";

import {
  QueryAgentsHandler,
  GetAgentByIdHandler,
  GetAgentTypesHandler,
  GetAgentStatusesHandler,
} from "./QueryAgents.handler";
import {
  QueryVMsHandler,
  GetVMByIdHandler,
  GetVMProvidersHandler,
  GetVMStatusesHandler,
} from "./QueryVMs.handler";
import {
  QueryK8sClustersHandler,
  GetK8sClusterByIdHandler,
  QueryK8sNamespacesHandler,
  QueryK8sNodesHandler,
  QueryK8sPodsHandler,
  QueryK8sDeploymentsHandler,
  QueryK8sPVsHandler,
  QueryK8sPVCsHandler,
  GetK8sResourceCountsHandler,
} from "./QueryK8s.handler";

export const InfrastructureQueryHandlers = [
  QueryAgentsHandler,
  GetAgentByIdHandler,
  GetAgentTypesHandler,
  GetAgentStatusesHandler,
  QueryVMsHandler,
  GetVMByIdHandler,
  GetVMProvidersHandler,
  GetVMStatusesHandler,
  QueryK8sClustersHandler,
  GetK8sClusterByIdHandler,
  QueryK8sNamespacesHandler,
  QueryK8sNodesHandler,
  QueryK8sPodsHandler,
  QueryK8sDeploymentsHandler,
  QueryK8sPVsHandler,
  QueryK8sPVCsHandler,
  GetK8sResourceCountsHandler,
];
