// Command Handlers
export * from "./CreateNode.handler";
export * from "./UpdateNode.handler";
export * from "./DeleteNode.handler";
export * from "./CreateConnection.handler";
export * from "./DeleteConnection.handler";

// Query Handlers
export * from "./GetNode.handler";
export * from "./ListNodes.handler";
export * from "./GetNodeConnections.handler";
export * from "./GetNetworkTopology.handler";
export * from "./GetNetworkFlow.handler";
export * from "./GetNetworkFlowsHandler";
export * from "./GetDnsQueriesHandler";
export * from "./GetNetworkPathsHandler";
export * from "./GetNodeTrafficHandler";
export * from "./GetTopologyGraph.handler";

import { CreateNodeHandler } from "./CreateNode.handler";
import { UpdateNodeHandler } from "./UpdateNode.handler";
import { DeleteNodeHandler } from "./DeleteNode.handler";
import { CreateConnectionHandler } from "./CreateConnection.handler";
import { DeleteConnectionHandler } from "./DeleteConnection.handler";
import { GetNodeHandler } from "./GetNode.handler";
import { ListNodesHandler } from "./ListNodes.handler";
import { GetNodeConnectionsHandler } from "./GetNodeConnections.handler";
import { GetNetworkTopologyHandler } from "./GetNetworkTopology.handler";
import { GetNetworkFlowHandler } from "./GetNetworkFlow.handler";
import { GetNetworkFlowsHandler } from "./GetNetworkFlowsHandler";
import { GetDnsQueriesHandler } from "./GetDnsQueriesHandler";
import { GetNetworkPathsHandler } from "./GetNetworkPathsHandler";
import { GetNodeTrafficHandler } from "./GetNodeTrafficHandler";
import { GetTopologyGraphHandler } from "./GetTopologyGraph.handler";

export const NetworkMapCommandHandlers = [
  CreateNodeHandler,
  UpdateNodeHandler,
  DeleteNodeHandler,
  CreateConnectionHandler,
  DeleteConnectionHandler,
];

export const NetworkMapQueryHandlers = [
  GetNodeHandler,
  ListNodesHandler,
  GetNodeConnectionsHandler,
  GetNetworkTopologyHandler,
  GetNetworkFlowHandler,
  GetNetworkFlowsHandler,
  GetDnsQueriesHandler,
  GetNetworkPathsHandler,
  GetNodeTrafficHandler,
  GetTopologyGraphHandler,
];
