import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  BaseStatisticsResponseDto,
  TrendDataDto,
  ResourceUsageDto,
  TimeRangeDto,
} from "@/shared/dto";
import { AgentStatusEnum } from "../../domain/value-objects";

/**
 * Agent status distribution
 */
export class AgentStatusDistributionDto {
  @ApiProperty({ description: "Number of healthy agents" })
  healthy: number = 0;

  @ApiProperty({ description: "Number of unhealthy agents" })
  unhealthy: number = 0;

  @ApiProperty({ description: "Number of offline agents" })
  offline: number = 0;

  @ApiProperty({ description: "Number of degraded agents" })
  degraded: number = 0;

  @ApiProperty({ description: "Number of warning agents" })
  warning: number = 0;

  @ApiProperty({ description: "Number of unknown status agents" })
  unknown: number = 0;
}

/**
 * Agent trends data
 */
export class AgentTrendsDto {
  @ApiPropertyOptional({
    description: "Total agents trend",
    type: TrendDataDto,
  })
  total?: TrendDataDto;

  @ApiPropertyOptional({
    description: "Online/healthy agents trend",
    type: TrendDataDto,
  })
  online?: TrendDataDto;

  @ApiPropertyOptional({ description: "CPU usage trend", type: TrendDataDto })
  avgCpuUsage?: TrendDataDto;

  @ApiPropertyOptional({
    description: "Memory usage trend",
    type: TrendDataDto,
  })
  avgMemoryUsage?: TrendDataDto;
}

/**
 * Agent statistics response DTO
 * Returns aggregated statistics for monitoring agents
 */
export class AgentStatsResponseDto extends BaseStatisticsResponseDto {
  @ApiProperty({
    description: "Count breakdown by agent status",
    type: AgentStatusDistributionDto,
  })
  byStatus: AgentStatusDistributionDto;

  @ApiProperty({
    description: "Count breakdown by cloud provider",
    type: "object",
    additionalProperties: { type: "number" },
    example: { aws: 10, gcp: 5, azure: 3, onprem: 2 },
  })
  byProvider: Record<string, number>;

  @ApiProperty({
    description: "Count breakdown by region",
    type: "object",
    additionalProperties: { type: "number" },
    example: { "us-west-2": 5, "eu-west-1": 8, "ap-southeast-3": 7 },
  })
  byRegion: Record<string, number>;

  @ApiProperty({
    description: "Count breakdown by agent type",
    type: "object",
    additionalProperties: { type: "number" },
    example: { "otel-collector": 15, "tfo-agent": 5 },
  })
  byType: Record<string, number>;

  @ApiProperty({
    description: "Aggregated resource usage across all agents",
    type: ResourceUsageDto,
  })
  resourceUsage: ResourceUsageDto;

  @ApiPropertyOptional({
    description: "Trend data comparing current to previous period",
    type: AgentTrendsDto,
  })
  trends?: AgentTrendsDto;

  static create(data: Partial<AgentStatsResponseDto>): AgentStatsResponseDto {
    const dto = new AgentStatsResponseDto();
    dto.total = data.total ?? 0;
    dto.timestamp = data.timestamp ?? new Date();
    dto.timeRange = data.timeRange;
    dto.byStatus = data.byStatus ?? new AgentStatusDistributionDto();
    dto.byProvider = data.byProvider ?? {};
    dto.byRegion = data.byRegion ?? {};
    dto.byType = data.byType ?? {};
    dto.resourceUsage = data.resourceUsage ?? {
      avgCpuUsage: 0,
      avgMemoryUsage: 0,
      totalCpuCores: 0,
      totalMemory: 0,
    };
    dto.trends = data.trends;
    return dto;
  }

  /**
   * Compute statistics from a list of agents
   */
  static fromAgents(
    agents: Array<{
      status: string;
      type: string;
      labels?: Record<string, string>;
      metrics?: {
        cpu?: { usage?: number; cores?: number };
        memory?: { usage?: number; total?: number };
      };
    }>,
    timeRange?: TimeRangeDto,
  ): AgentStatsResponseDto {
    const dto = new AgentStatsResponseDto();
    dto.total = agents.length;
    dto.timestamp = new Date();
    dto.timeRange = timeRange;

    // Initialize status distribution
    dto.byStatus = new AgentStatusDistributionDto();
    dto.byProvider = {};
    dto.byRegion = {};
    dto.byType = {};

    // Aggregation accumulators
    let totalCpu = 0;
    let totalMemory = 0;
    let cpuCount = 0;
    let memoryCount = 0;
    let totalCores = 0;
    let totalMemoryBytes = 0;

    for (const agent of agents) {
      // Status distribution
      const status = agent.status as AgentStatusEnum;
      switch (status) {
        case AgentStatusEnum.HEALTHY:
          dto.byStatus.healthy++;
          break;
        case AgentStatusEnum.UNHEALTHY:
          dto.byStatus.unhealthy++;
          break;
        case AgentStatusEnum.OFFLINE:
          dto.byStatus.offline++;
          break;
        case AgentStatusEnum.DEGRADED:
          dto.byStatus.degraded++;
          break;
        case AgentStatusEnum.WARNING:
          dto.byStatus.warning++;
          break;
        default:
          dto.byStatus.unknown++;
      }

      // Type distribution
      if (agent.type) {
        dto.byType[agent.type] = (dto.byType[agent.type] || 0) + 1;
      }

      // Provider and region from labels
      if (agent.labels) {
        const provider =
          agent.labels["cloud.provider"] ||
          agent.labels["provider"] ||
          "unknown";
        const region =
          agent.labels["cloud.region"] || agent.labels["region"] || "unknown";

        dto.byProvider[provider] = (dto.byProvider[provider] || 0) + 1;
        dto.byRegion[region] = (dto.byRegion[region] || 0) + 1;
      }

      // Resource usage
      if (agent.metrics) {
        if (agent.metrics.cpu?.usage !== undefined) {
          totalCpu += agent.metrics.cpu.usage;
          cpuCount++;
        }
        if (agent.metrics.cpu?.cores !== undefined) {
          totalCores += agent.metrics.cpu.cores;
        }
        if (agent.metrics.memory?.usage !== undefined) {
          totalMemory += agent.metrics.memory.usage;
          memoryCount++;
        }
        if (agent.metrics.memory?.total !== undefined) {
          totalMemoryBytes += agent.metrics.memory.total;
        }
      }
    }

    dto.resourceUsage = {
      avgCpuUsage: cpuCount > 0 ? totalCpu / cpuCount : 0,
      avgMemoryUsage: memoryCount > 0 ? totalMemory / memoryCount : 0,
      totalCpuCores: totalCores,
      totalMemory: totalMemoryBytes,
    };

    return dto;
  }
}
