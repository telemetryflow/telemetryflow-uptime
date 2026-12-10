import { CreateAgentsTable1711000000001 } from './1711000000001-CreateAgentsTable';
import { CreateAgentHealthChecksTable1711000000002 } from './1711000000002-CreateAgentHealthChecksTable';

export const AgentMigrations = [
  CreateAgentsTable1711000000001,
  CreateAgentHealthChecksTable1711000000002,
];

export const AgentMigrationConfig = {
  moduleName: 'monitoring-agent',
  database: 'postgres' as const,
  migrations: AgentMigrations,
};

export { CreateAgentsTable1711000000001, CreateAgentHealthChecksTable1711000000002 };
