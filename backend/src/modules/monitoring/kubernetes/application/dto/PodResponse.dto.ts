import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class ContainerInfoDto {
  @ApiProperty({ description: "Container name" })
  name: string;

  @ApiProperty({ description: "Container image" })
  image: string;

  @ApiProperty({ description: "Container ready status" })
  ready: boolean;

  @ApiProperty({ description: "Restart count" })
  restartCount: number;

  @ApiProperty({ description: "Container state" })
  state: string;
}

export class PodResponseDto {
  @ApiProperty({ description: "Pod ID" })
  id: string;

  @ApiProperty({ description: "Cluster ID" })
  clusterId: string;

  @ApiPropertyOptional({ description: "Namespace ID" })
  namespaceId?: string;

  @ApiPropertyOptional({ description: "Node ID" })
  nodeId?: string;

  @ApiProperty({ description: "Pod name" })
  name: string;

  @ApiPropertyOptional({ description: "Pod UID" })
  uid?: string;

  @ApiProperty({ description: "Pod phase", example: "Running" })
  phase: string;

  @ApiPropertyOptional({ description: "Pod IP" })
  ip?: string;

  @ApiPropertyOptional({ description: "QoS class" })
  qosClass?: string;

  @ApiProperty({ description: "Restart count" })
  restartCount: number;

  @ApiPropertyOptional({ description: "Pod start time (ISO8601)" })
  startTime?: Date;

  @ApiProperty({ description: "Containers", type: [ContainerInfoDto] })
  containers: ContainerInfoDto[];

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

export class PodListResponseDto {
  @ApiProperty({ description: "List of pods", type: [PodResponseDto] })
  pods: PodResponseDto[];

  @ApiProperty({ description: "Total count" })
  total: number;

  @ApiProperty({ description: "Current page" })
  page: number;

  @ApiProperty({ description: "Items per page" })
  limit: number;

  @ApiProperty({ description: "Total pages" })
  totalPages: number;
}
