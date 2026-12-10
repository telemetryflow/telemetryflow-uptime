export * from './RegisterAgent.handler';
export * from './UpdateAgent.handler';
export * from './DeregisterAgent.handler';
export * from './RecordHeartbeat.handler';
export * from './GetAgent.handler';
export * from './ListAgents.handler';
export * from './GetAgentHealth.handler';
export * from './GetAgentStats.handler';

import { RegisterAgentHandler } from './RegisterAgent.handler';
import { UpdateAgentHandler } from './UpdateAgent.handler';
import { DeregisterAgentHandler } from './DeregisterAgent.handler';
import { RecordHeartbeatHandler } from './RecordHeartbeat.handler';
import { GetAgentHandler } from './GetAgent.handler';
import { ListAgentsHandler } from './ListAgents.handler';
import { GetAgentHealthHandler } from './GetAgentHealth.handler';
import { GetAgentStatsHandler } from './GetAgentStats.handler';

export const AgentCommandHandlers = [
  RegisterAgentHandler,
  UpdateAgentHandler,
  DeregisterAgentHandler,
  RecordHeartbeatHandler,
];

export const AgentQueryHandlers = [
  GetAgentHandler,
  ListAgentsHandler,
  GetAgentHealthHandler,
  GetAgentStatsHandler,
];
