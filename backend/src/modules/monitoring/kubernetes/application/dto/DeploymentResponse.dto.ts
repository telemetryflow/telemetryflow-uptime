import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  DeploymentStrategy,
  DeploymentContainerSpec,
  DeploymentCondition,
} from "../../domain/entities/KubernetesDeployment";

export class DeploymentResponseDto {
  @ApiProperty({ description: "Deployment ID" })
  id: string;

  @ApiProperty({ description: "Cluster ID" })
  clusterId: string;

  @ApiProperty({ description: "Namespace ID" })
  namespaceId: string;

  @ApiPropertyOptional({ description: "Namespace name (resolved from namespace_id)" })
  namespaceName?: string;

  @ApiProperty({ description: "Organization ID" })
  organizationId: string;

  @ApiProperty({ description: "Deployment name" })
  name: string;

  @ApiPropertyOptional({ description: "Kubernetes UID" })
  uid?: string;

  @ApiProperty({ description: "Desired replica count" })
  replicas: number;

  @ApiProperty({ description: "Ready replica count" })
  readyReplicas: number;

  @ApiProperty({ description: "Available replica count" })
  availableReplicas: number;

  @ApiProperty({ description: "Unavailable replica count" })
  unavailableReplicas: number;

  @ApiProperty({ description: "Updated replica count" })
  updatedReplicas: number;

  @ApiProperty({
    description: "Deployment strategy",
    type: "object",
    additionalProperties: true,
  })
  strategy: DeploymentStrategy;

  @ApiProperty({
    description: "Container specifications",
    type: "array",
    items: { type: "object" },
  })
  containers: DeploymentContainerSpec[];

  @ApiProperty({
    description: "Kubernetes labels",
    type: "object",
    additionalProperties: true,
  })
  labels: Record<string, string>;

  @ApiProperty({
    description: "Kubernetes annotations",
    type: "object",
    additionalProperties: true,
  })
  annotations: Record<string, string>;

  @ApiProperty({
    description: "Pod selector",
    type: "object",
    additionalProperties: true,
  })
  selector: Record<string, string>;

  @ApiProperty({
    description: "Deployment conditions",
    type: "array",
    items: { type: "object" },
  })
  conditions: DeploymentCondition[];

  @ApiProperty({
    description: "Health status",
    enum: ["healthy", "progressing", "degraded", "failed"],
  })
  healthStatus: "healthy" | "progressing" | "degraded" | "failed";

  @ApiProperty({ description: "Readiness percentage" })
  readinessPercentage: number;

  @ApiProperty({ description: "Created timestamp" })
  createdAt: Date;

  @ApiProperty({ description: "Updated timestamp" })
  updatedAt: Date;
}

export class DeploymentListResponseDto {
  @ApiProperty({
    description: "List of deployments",
    type: [DeploymentResponseDto],
  })
  deployments: DeploymentResponseDto[];

  @ApiProperty({ description: "Total count" })
  total: number;

  @ApiProperty({ description: "Current page" })
  page: number;

  @ApiProperty({ description: "Page size" })
  limit: number;

  @ApiProperty({ description: "Total pages" })
  totalPages: number;
}
