import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { ListAgentsQuery } from "../queries";
import { AgentListResponseDto, AgentResponseDto } from "../dto";
import { IAgentRepository, AGENT_REPOSITORY } from "../../domain/repositories";
import {
  IAgentHealthRepository,
  AGENT_HEALTH_REPOSITORY,
} from "../../infrastructure/persistence/IAgentHealthRepository";
import { extractMetricsFromHealth, hostContextFromLabels, batchHostContextFromVMs } from "./GetAgent.handler";
import { VirtualMachineEntity } from "@/modules/monitoring/vm/infrastructure/persistence/entities";

@QueryHandler(ListAgentsQuery)
export class ListAgentsHandler implements IQueryHandler<ListAgentsQuery> {
  // Agents heartbeat every 60s — anything silent for 5+ minutes is stale
  // (pod deleted, node replaced). Stored status never flips on its own, so
  // derive it from heartbeat age at read time.
  private static readonly OFFLINE_AFTER_MS = 5 * 60 * 1000;

  private static deriveStatus(
    storedStatus: string,
    lastHeartbeat: Date | null | undefined,
  ): string {
    if (
      lastHeartbeat &&
      Date.now() - lastHeartbeat.getTime() >
        ListAgentsHandler.OFFLINE_AFTER_MS
    ) {
      return "offline";
    }
    return storedStatus;
  }

  constructor(
    @Inject(AGENT_REPOSITORY)
    private readonly agentRepository: IAgentRepository,
    @Inject(AGENT_HEALTH_REPOSITORY)
    private readonly healthRepository: IAgentHealthRepository,
    @InjectRepository(VirtualMachineEntity)
    private readonly vmRepository: Repository<VirtualMachineEntity>,
  ) {}

  async execute(query: ListAgentsQuery): Promise<AgentListResponseDto> {
    const result = await this.agentRepository.findAll(
      {
        organizationId: query.organizationId,
        workspaceId: query.workspaceId,
        tenantId: query.tenantId,
        type: query.type,
        status: query.status,
        name: query.name,
        host: query.host,
        lastSeenWithinMinutes: query.lastSeenWithinMinutes,
      },
      {
        page: query.page,
        limit: query.limit,
      },
    );

    // Batch-fetch latest health check for all agents in one query
    const agentIds = result.agents.map((a) => a.getId().getValue());
    const [healthMap, vmHostContextMap] = await Promise.all([
      this.healthRepository.findLatestByAgentIds(agentIds),
      batchHostContextFromVMs(this.vmRepository, agentIds),
    ]);

    const agents: AgentResponseDto[] = result.agents.map((agent) => {
      const id = agent.getId().getValue();
      const health = healthMap.get(id) || null;
      const { latestMetrics, systemInfo, hostContext } =
        extractMetricsFromHealth(health);

      // Fallback chain: health metrics → agent labels → linked VM record
      const resolvedHostContext =
        hostContext ||
        hostContextFromLabels(agent.getLabels()) ||
        vmHostContextMap.get(id);

      return {
        id,
        name: agent.getName(),
        type: agent.getType().getValue(),
        host: agent.getHost(),
        port: agent.getPort(),
        status: ListAgentsHandler.deriveStatus(
          agent.getStatus().getValue(),
          agent.getLastHeartbeat(),
        ),
        version: agent.getVersion(),
        labels: agent.getLabels(),
        config: agent.getConfig(),
        lastHeartbeat: agent.getLastHeartbeat(),
        organizationId: agent.getOrganizationId(),
        workspaceId: agent.getWorkspaceId(),
        tenantId: agent.getTenantId(),
        createdAt: agent.getCreatedAt(),
        updatedAt: agent.getUpdatedAt(),
        latestMetrics,
        systemInfo,
        hostContext: resolvedHostContext,
      };
    });

    return {
      agents,
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    };
  }
}
