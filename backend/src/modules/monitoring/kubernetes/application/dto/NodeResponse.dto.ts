import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class NodeResponseDto {
  @ApiProperty({ description: "Node ID" })
  id: string;

  @ApiProperty({ description: "Cluster ID" })
  clusterId: string;

  @ApiProperty({ description: "Node name" })
  name: string;

  @ApiPropertyOptional({ description: "Node UID" })
  uid?: string;

  @ApiProperty({ description: "Node status", example: "Ready" })
  status: string;

  @ApiProperty({ description: "Node roles", type: [String] })
  roles: string[];

  @ApiPropertyOptional({ description: "Kubernetes version" })
  kubernetesVersion?: string;

  @ApiPropertyOptional({ description: "OS image" })
  osImage?: string;

  @ApiPropertyOptional({ description: "Container runtime" })
  containerRuntime?: string;

  @ApiPropertyOptional({ description: "CPU capacity" })
  cpuCapacity?: string;

  @ApiPropertyOptional({ description: "Memory capacity" })
  memoryCapacity?: string;

  @ApiPropertyOptional({ description: "Pod capacity" })
  podCapacity?: number;

  @ApiProperty({
    description: "Labels",
    type: "object",
    additionalProperties: true,
  })
  labels: Record<string, string>;

  @ApiProperty({
    description: "Annotations",
    type: "object",
    additionalProperties: true,
  })
  annotations: Record<string, string>;

  @ApiProperty({ description: "Conditions", type: "array" })
  conditions: Record<string, unknown>[];

  @ApiProperty({ description: "Created timestamp" })
  createdAt: Date;

  @ApiProperty({ description: "Updated timestamp" })
  updatedAt: Date;
}
