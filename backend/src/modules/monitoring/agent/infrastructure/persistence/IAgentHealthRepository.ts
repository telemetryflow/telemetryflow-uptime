export interface AgentHealthCheckRecord {
  id?: string;
  agentId: string;
  status: string;
  responseTimeMs?: number;
  errorMessage?: string;
  metrics: Record<string, unknown>;
  checkedAt: Date;
}

export interface IAgentHealthRepository {
  save(record: AgentHealthCheckRecord): Promise<void>;
  findByAgentId(
    agentId: string,
    limit?: number,
    from?: Date,
    to?: Date,
  ): Promise<AgentHealthCheckRecord[]>;
  /** Return the single most recent health check for an agent */
  findLatestByAgentId(agentId: string): Promise<AgentHealthCheckRecord | null>;
  /** Return the most recent health check for each agent in the list (batch) */
  findLatestByAgentIds(
    agentIds: string[],
  ): Promise<Map<string, AgentHealthCheckRecord>>;
  deleteByAgentId(agentId: string): Promise<void>;
}

export const AGENT_HEALTH_REPOSITORY = "IAgentHealthRepository";
