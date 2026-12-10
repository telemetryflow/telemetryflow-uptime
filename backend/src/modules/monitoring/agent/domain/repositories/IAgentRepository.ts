import { Agent } from '../aggregates/Agent';
import { AgentId } from '../value-objects';

export interface AgentFilter {
  organizationId?: string;
  workspaceId?: string;
  tenantId?: string;
  type?: string;
  status?: string;
  name?: string;
  host?: string;
  /** Hide agents with no heartbeat within this many minutes (default: 1440 = 24h) */
  lastSeenWithinMinutes?: number;
}

export interface AgentPagination {
  page: number;
  limit: number;
}

export interface AgentListResult {
  agents: Agent[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IAgentRepository {
  findById(id: AgentId): Promise<Agent | null>;
  findByName(name: string, organizationId: string): Promise<Agent | null>;
  findByHost(host: string, organizationId: string): Promise<Agent | null>;
  findAll(filter: AgentFilter, pagination: AgentPagination): Promise<AgentListResult>;
  findStaleAgents(thresholdMinutes: number, organizationId?: string): Promise<Agent[]>;
  save(agent: Agent): Promise<void>;
  delete(id: AgentId): Promise<void>;
  softDelete(id: AgentId): Promise<void>;
}

export const AGENT_REPOSITORY = 'IAgentRepository';
