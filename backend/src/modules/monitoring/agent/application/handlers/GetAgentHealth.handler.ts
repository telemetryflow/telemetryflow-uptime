import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetAgentHealthQuery } from "../queries";
import { AgentHealthResponseDto } from "../dto";
import { AgentId } from "../../domain/value-objects";
import { IAgentRepository, AGENT_REPOSITORY } from "../../domain/repositories";
import {
  IAgentHealthRepository,
  AGENT_HEALTH_REPOSITORY,
} from "../../infrastructure/persistence/IAgentHealthRepository";

@QueryHandler(GetAgentHealthQuery)
export class GetAgentHealthHandler implements IQueryHandler<GetAgentHealthQuery> {
  constructor(
    @Inject(AGENT_REPOSITORY)
    private readonly agentRepository: IAgentRepository,
    @Inject(AGENT_HEALTH_REPOSITORY)
    private readonly healthRepository: IAgentHealthRepository,
  ) {}

  // Derive status from heartbeat age — stored status stays 'healthy' forever
  // for dead agents (pod deleted, node replaced). See ListAgentsHandler.
  private static readonly OFFLINE_AFTER_MS = 5 * 60 * 1000;
  private static deriveStatus(stored: string, hb: Date | null | undefined): string {
    return hb && Date.now() - hb.getTime() > this.OFFLINE_AFTER_MS ? "offline" : stored;
  }

  async execute(query: GetAgentHealthQuery): Promise<AgentHealthResponseDto> {
    const agentId = AgentId.fromString(query.agentId);
    const agent = await this.agentRepository.findById(agentId);

    if (!agent) {
      throw new NotFoundException(`Agent with id '${query.agentId}' not found`);
    }

    // Tenant isolation: a caller scoped to an org may only read its own agents.
    // Org-less callers (platform super-admin) bypass, matching ListAgentsHandler.
    if (
      query.organizationId &&
      agent.getOrganizationId() !== query.organizationId
    ) {
      throw new NotFoundException(`Agent with id '${query.agentId}' not found`);
    }

    const healthHistory = await this.healthRepository.findByAgentId(
      query.agentId,
      query.limit,
      query.from,
      query.to,
    );

    return {
      agentId: query.agentId,
      currentStatus: GetAgentHealthHandler.deriveStatus(agent.getStatus().getValue(), agent.getLastHeartbeat()),
      history: healthHistory.map((h) => ({
        id: h.id,
        agentId: h.agentId,
        status: h.status,
        responseTimeMs: h.responseTimeMs,
        errorMessage: h.errorMessage,
        metrics: h.metrics,
        checkedAt: h.checkedAt,
      })),
      total: healthHistory.length,
    };
  }
}
