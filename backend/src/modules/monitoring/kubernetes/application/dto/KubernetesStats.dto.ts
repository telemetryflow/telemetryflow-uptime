import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  BaseStatisticsResponseDto,
  TrendDataDto,
  TimeRangeDto,
} from "@/shared/dto";

/**
 * Cluster statistics breakdown
 */
export class ClusterStatsDto {
  @ApiProperty({ description: "Total number of clusters" })
  total: number = 0;

  @ApiProperty({
    description: "Count breakdown by cloud provider",
    type: "object",
    additionalProperties: { type: "number" },
    example: { eks: 2, gke: 1, aks: 1, onprem: 1 },
  })
  byProvider: Record<string, number> = {};

  @ApiProperty({
    description: "Count breakdown by status",
    type: "object",
    additionalProperties: { type: "number" },
    example: { connected: 4, disconnected: 1 },
  })
  byStatus: Record<string, number> = {};
}

/**
 * Node statistics breakdown
 */
export class NodeStatsDto {
  @ApiProperty({ description: "Total number of nodes" })
  total: number = 0;

  @ApiProperty({ description: "Number of Ready nodes" })
  ready: number = 0;

  @ApiProperty({ description: "Number of NotReady nodes" })
  notReady: number = 0;

  @ApiProperty({
    description: "Count breakdown by condition",
    type: "object",
    additionalProperties: { type: "number" },
    example: { Ready: 10, NotReady: 2, Unknown: 1 },
  })
  byCondition: Record<string, number> = {};
}

/**
 * Pod statistics breakdown
 */
export class PodStatsDto {
  @ApiProperty({ description: "Total number of pods" })
  total: number = 0;

  @ApiProperty({ description: "Number of Running pods" })
  running: number = 0;

  @ApiProperty({ description: "Number of Pending pods" })
  pending: number = 0;

  @ApiProperty({ description: "Number of Failed pods" })
  failed: number = 0;

  @ApiProperty({ description: "Number of Succeeded pods" })
  succeeded: number = 0;

  @ApiProperty({
    description: "Count breakdown by namespace",
    type: "object",
    additionalProperties: { type: "number" },
    example: { default: 10, "kube-system": 20, monitoring: 5 },
  })
  byNamespace: Record<string, number> = {};
}

/**
 * Deployment statistics breakdown
 */
export class DeploymentStatsDto {
  @ApiProperty({ description: "Total number of deployments" })
  total: number = 0;

  @ApiProperty({ description: "Number of Available deployments" })
  available: number = 0;

  @ApiProperty({ description: "Number of Progressing deployments" })
  progressing: number = 0;

  @ApiProperty({ description: "Number of Degraded deployments" })
  degraded: number = 0;
}

/**
 * Kubernetes resource usage statistics
 */
export class K8sResourceUsageDto {
  @ApiProperty({ description: "Total CPU requested (millicores)" })
  cpuRequested: number = 0;

  @ApiProperty({ description: "Total CPU limit (millicores)" })
  cpuLimit: number = 0;

  @ApiProperty({ description: "Total CPU used (millicores)" })
  cpuUsed: number = 0;

  @ApiProperty({ description: "Total memory requested (bytes)" })
  memoryRequested: number = 0;

  @ApiProperty({ description: "Total memory limit (bytes)" })
  memoryLimit: number = 0;

  @ApiProperty({ description: "Total memory used (bytes)" })
  memoryUsed: number = 0;
}

/**
 * Kubernetes statistics response DTO
 * Returns aggregated statistics for Kubernetes resources
 */
export class KubernetesStatsResponseDto extends BaseStatisticsResponseDto {
  @ApiProperty({
    description: "Cluster statistics",
    type: ClusterStatsDto,
  })
  clusters: ClusterStatsDto;

  @ApiProperty({
    description: "Node statistics",
    type: NodeStatsDto,
  })
  nodes: NodeStatsDto;

  @ApiProperty({
    description: "Pod statistics",
    type: PodStatsDto,
  })
  pods: PodStatsDto;

  @ApiProperty({
    description: "Deployment statistics",
    type: DeploymentStatsDto,
  })
  deployments: DeploymentStatsDto;

  @ApiPropertyOptional({
    description: "Aggregated resource usage across all clusters",
    type: K8sResourceUsageDto,
  })
  resourceUsage?: K8sResourceUsageDto;

  @ApiPropertyOptional({
    description: "Trend data comparing current to previous period",
    type: "object",
    additionalProperties: true,
  })
  trends?: {
    clusters?: TrendDataDto;
    nodes?: TrendDataDto;
    pods?: TrendDataDto;
    deployments?: TrendDataDto;
  };

  static create(
    data: Partial<KubernetesStatsResponseDto>,
  ): KubernetesStatsResponseDto {
    const dto = new KubernetesStatsResponseDto();
    dto.total = data.total ?? 0;
    dto.timestamp = data.timestamp ?? new Date();
    dto.timeRange = data.timeRange;
    dto.clusters = data.clusters ?? new ClusterStatsDto();
    dto.nodes = data.nodes ?? new NodeStatsDto();
    dto.pods = data.pods ?? new PodStatsDto();
    dto.deployments = data.deployments ?? new DeploymentStatsDto();
    dto.resourceUsage = data.resourceUsage;
    dto.trends = data.trends;
    return dto;
  }
}
