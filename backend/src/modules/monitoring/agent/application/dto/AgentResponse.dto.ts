import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { AgentHostMetricsDto } from "../../presentation/dto/AgentMetrics.dto";

/**
 * System Info DTO - Maps to TFO-Agent SystemInfo
 * Updated: TASK-02 - Aligned with frontend types
 */
export class AgentSystemInfoDto {
  @ApiProperty({ description: "Hostname", example: "server-01" })
  hostname: string;

  @ApiProperty({ description: "Operating system", example: "linux" })
  os: string;

  @ApiProperty({ description: "Platform", example: "ubuntu" })
  platform: string;

  @ApiPropertyOptional({ description: "Platform family", example: "debian" })
  platformFamily?: string;

  @ApiPropertyOptional({ description: "Platform version", example: "22.04" })
  platformVersion?: string;

  @ApiPropertyOptional({
    description: "Kernel version",
    example: "5.15.0-generic",
  })
  kernelVersion?: string;

  @ApiPropertyOptional({
    description: "Kernel architecture",
    example: "x86_64",
  })
  kernelArch?: string;

  @ApiPropertyOptional({ description: "Virtualization system", example: "kvm" })
  virtualizationSystem?: string;

  @ApiPropertyOptional({ description: "Virtualization role", example: "guest" })
  virtualizationRole?: string;

  @ApiPropertyOptional({ description: "Host ID" })
  hostId?: string;

  @ApiPropertyOptional({ description: "System uptime in seconds" })
  uptime?: number;

  @ApiPropertyOptional({ description: "Boot time as unix timestamp" })
  bootTime?: number;

  @ApiPropertyOptional({ description: "Number of processes running" })
  procs?: number;

  @ApiPropertyOptional({
    description: "System timezone",
    example: "Asia/Jakarta",
  })
  timezone?: string;

  @ApiPropertyOptional({ description: "Timezone offset in seconds" })
  timezoneOffset?: number;
}

/**
 * Host Context DTO - K8s node or VM context
 * Updated: TASK-02 - Aligned with frontend types
 */
export class AgentHostContextDto {
  @ApiProperty({ description: "Host type", enum: ["k8s-node", "vm"] })
  type: "k8s-node" | "vm";

  @ApiPropertyOptional({ description: "VM ID (for VM type)" })
  vmId?: string;

  @ApiPropertyOptional({ description: "VM name (for VM type)" })
  vmName?: string;

  @ApiPropertyOptional({ description: "Cloud provider", example: "aws" })
  provider?: string;

  @ApiPropertyOptional({ description: "Region", example: "ap-southeast-3" })
  region?: string;

  @ApiPropertyOptional({ description: "Instance type", example: "t3.medium" })
  instanceType?: string;

  // K8s specific fields
  @ApiPropertyOptional({ description: "K8s cluster ID" })
  clusterId?: string;

  @ApiPropertyOptional({ description: "K8s cluster name" })
  clusterName?: string;

  @ApiPropertyOptional({ description: "K8s availability zone" })
  zone?: string;

  @ApiPropertyOptional({ description: "Kubelet version" })
  kubeletVersion?: string;

  @ApiPropertyOptional({ description: "Number of pods running on this node" })
  podsRunning?: number;

  @ApiPropertyOptional({ description: "Pod capacity of this node" })
  podsCapacity?: number;
}

/**
 * Agent Response DTO
 * Updated: TASK-02 - Added latestMetrics, systemInfo, hostContext fields
 */
export class AgentResponseDto {
  @ApiProperty({ description: "Agent ID" })
  id: string;

  @ApiProperty({ description: "Agent name" })
  name: string;

  @ApiProperty({ description: "Agent type", example: "otel-collector" })
  type: string;

  @ApiProperty({ description: "Agent host" })
  host: string;

  @ApiPropertyOptional({ description: "Agent port" })
  port?: number;

  @ApiProperty({
    description: "Agent status",
    example: "healthy",
    enum: ["healthy", "unhealthy", "unknown", "offline", "degraded", "warning"],
  })
  status: string;

  @ApiPropertyOptional({ description: "Agent version" })
  version?: string;

  @ApiProperty({ description: "Agent labels", type: "object", additionalProperties: true })
  labels: Record<string, string>;

  @ApiProperty({ description: "Agent configuration", type: "object", additionalProperties: true })
  config: Record<string, unknown>;

  @ApiPropertyOptional({ description: "Last heartbeat timestamp" })
  lastHeartbeat?: Date;

  @ApiProperty({ description: "Organization ID" })
  organizationId: string;

  @ApiPropertyOptional({ description: "Workspace ID" })
  workspaceId?: string;

  @ApiPropertyOptional({ description: "Tenant ID" })
  tenantId?: string;

  @ApiProperty({ description: "Created timestamp" })
  createdAt: Date;

  @ApiProperty({ description: "Updated timestamp" })
  updatedAt: Date;

  // NEW: Fields to align with frontend types (TASK-02)
  @ApiPropertyOptional({
    description: "Latest metrics from agent heartbeat",
    type: AgentHostMetricsDto,
  })
  latestMetrics?: AgentHostMetricsDto;

  @ApiPropertyOptional({
    description: "System information from agent",
    type: AgentSystemInfoDto,
  })
  systemInfo?: AgentSystemInfoDto;

  @ApiPropertyOptional({
    description: "Host context (K8s node or VM)",
    type: AgentHostContextDto,
  })
  hostContext?: AgentHostContextDto;
}

export class AgentListResponseDto {
  @ApiProperty({ description: "List of agents", type: [AgentResponseDto] })
  agents: AgentResponseDto[];

  @ApiProperty({ description: "Total count" })
  total: number;

  @ApiProperty({ description: "Current page" })
  page: number;

  @ApiProperty({ description: "Items per page" })
  limit: number;

  @ApiProperty({ description: "Total pages" })
  totalPages: number;
}
