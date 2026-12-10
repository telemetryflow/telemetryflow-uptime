import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class ClusterResponseDto {
  @ApiProperty({ description: "Cluster ID" })
  id: string;

  @ApiProperty({ description: "Cluster name" })
  name: string;

  @ApiPropertyOptional({ description: "Display name" })
  displayName?: string;

  @ApiPropertyOptional({ description: "API server URL" })
  apiServerUrl?: string;

  @ApiPropertyOptional({ description: "Kubernetes version" })
  version?: string;

  @ApiProperty({ description: "Cluster provider", example: "eks" })
  provider: string;

  @ApiPropertyOptional({ description: "Region" })
  region?: string;

  @ApiProperty({ description: "Cluster status", example: "healthy" })
  status: string;

  @ApiProperty({ description: "Node count" })
  nodeCount: number;

  @ApiProperty({ description: "Pod count" })
  podCount: number;

  @ApiProperty({ description: "Namespace count" })
  namespaceCount: number;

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

  @ApiProperty({ description: "Organization ID" })
  organizationId: string;

  @ApiPropertyOptional({ description: "Workspace ID" })
  workspaceId?: string;

  @ApiPropertyOptional({ description: "Tenant ID" })
  tenantId?: string;

  @ApiPropertyOptional({
    description:
      "UUID of the API Key bound to this cluster for TFO Agent ingestion authentication",
  })
  apiKeyId?: string;

  @ApiProperty({ description: "Created timestamp" })
  createdAt: Date;

  @ApiProperty({ description: "Updated timestamp" })
  updatedAt: Date;
}

export class ClusterListResponseDto {
  @ApiProperty({ description: "List of clusters", type: [ClusterResponseDto] })
  clusters: ClusterResponseDto[];

  @ApiProperty({ description: "Total count" })
  total: number;

  @ApiProperty({ description: "Current page" })
  page: number;

  @ApiProperty({ description: "Items per page" })
  limit: number;

  @ApiProperty({ description: "Total pages" })
  totalPages: number;
}
