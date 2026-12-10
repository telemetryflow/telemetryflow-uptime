import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { GetAgentStatsQuery } from "../queries";
import { AgentStatsResponseDto } from "../dto";
import { IAgentRepository, AGENT_REPOSITORY } from "../../domain/repositories";
import { TrendDataDto, TimeRangeDto } from "@/shared/dto";

@QueryHandler(GetAgentStatsQuery)
export class GetAgentStatsHandler implements IQueryHandler<GetAgentStatsQuery> {
  constructor(
    @Inject(AGENT_REPOSITORY)
    private readonly agentRepository: IAgentRepository,
  ) {}

  // Derive status from heartbeat age — stored status stays 'healthy' forever
  // for dead agents (pod deleted, node replaced). See ListAgentsHandler.
  private static readonly OFFLINE_AFTER_MS = 5 * 60 * 1000;
  private static deriveStatus(stored: string, hb: Date | null | undefined): string {
    return hb && Date.now() - hb.getTime() > this.OFFLINE_AFTER_MS ? "offline" : stored;
  }

  async execute(query: GetAgentStatsQuery): Promise<AgentStatsResponseDto> {
    // Fetch all agents for the organization (no pagination for stats)
    const result = await this.agentRepository.findAll(
      {
        organizationId: query.organizationId,
        workspaceId: query.workspaceId,
      },
      {
        page: 1,
        limit: 10000, // Get all agents for stats calculation
      },
    );

    // Build time range if provided
    let timeRange: TimeRangeDto | undefined;
    if (query.from && query.to) {
      timeRange = {
        from: query.from,
        to: query.to,
      };
    }

    // Map domain agents to stats format
    const agentData = result.agents.map((agent) => {
      // Get metrics from the latest heartbeat if available
      const metrics = this.extractMetricsFromAgent(agent);

      return {
        status: GetAgentStatsHandler.deriveStatus(agent.getStatus().getValue(), agent.getLastHeartbeat()),
        type: agent.getType().getValue(),
        labels: agent.getLabels(),
        metrics,
      };
    });

    // Compute statistics
    const stats = AgentStatsResponseDto.fromAgents(agentData, timeRange);

    // Calculate trends (comparing to previous period would require historical data)
    // For now, we'll return undefined trends - can be enhanced later
    stats.trends = {
      total: TrendDataDto.calculate(stats.total, stats.total),
      online: TrendDataDto.calculate(
        stats.byStatus.healthy +
          stats.byStatus.degraded +
          stats.byStatus.warning,
        stats.byStatus.healthy +
          stats.byStatus.degraded +
          stats.byStatus.warning,
      ),
      avgCpuUsage: TrendDataDto.calculate(
        stats.resourceUsage.avgCpuUsage,
        stats.resourceUsage.avgCpuUsage,
      ),
      avgMemoryUsage: TrendDataDto.calculate(
        stats.resourceUsage.avgMemoryUsage,
        stats.resourceUsage.avgMemoryUsage,
      ),
    };

    return stats;
  }

  private extractMetricsFromAgent(agent: any): {
    cpu?: { usage?: number; cores?: number };
    memory?: { usage?: number; total?: number };
  } {
    // Try to extract metrics from agent config or labels
    // This depends on how agents report their metrics
    const config = agent.getConfig?.() || {};
    const labels = agent.getLabels?.() || {};

    const metrics: {
      cpu?: { usage?: number; cores?: number };
      memory?: { usage?: number; total?: number };
    } = {};

    // Extract CPU metrics
    if (config.cpu_usage !== undefined || labels["cpu.usage"] !== undefined) {
      metrics.cpu = {
        usage: parseFloat(config.cpu_usage || labels["cpu.usage"] || "0"),
        cores: parseInt(config.cpu_cores || labels["cpu.cores"] || "0", 10),
      };
    }

    // Extract memory metrics
    if (
      config.memory_usage !== undefined ||
      labels["memory.usage"] !== undefined
    ) {
      metrics.memory = {
        usage: parseFloat(config.memory_usage || labels["memory.usage"] || "0"),
        total: parseInt(
          config.memory_total || labels["memory.total"] || "0",
          10,
        ),
      };
    }

    return metrics;
  }
}
