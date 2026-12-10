import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetDeploymentQuery } from "../queries";
import { DeploymentResponseDto } from "../dto";
import {
  IDeploymentRepository,
  DEPLOYMENT_REPOSITORY,
} from "../../domain/repositories";

@QueryHandler(GetDeploymentQuery)
export class GetDeploymentHandler implements IQueryHandler<GetDeploymentQuery> {
  constructor(
    @Inject(DEPLOYMENT_REPOSITORY)
    private readonly deploymentRepository: IDeploymentRepository,
  ) {}

  async execute(query: GetDeploymentQuery): Promise<DeploymentResponseDto> {
    const deployment = await this.deploymentRepository.findById(query.id);

    if (!deployment) {
      throw new NotFoundException(`Deployment with ID ${query.id} not found`);
    }

    if (deployment.getOrganizationId() !== query.organizationId) {
      throw new NotFoundException(`Deployment with ID ${query.id} not found`);
    }

    return {
      id: deployment.getId(),
      clusterId: deployment.getClusterId(),
      namespaceId: deployment.getNamespaceId(),
      organizationId: deployment.getOrganizationId(),
      name: deployment.getName(),
      uid: deployment.getUid(),
      replicas: deployment.getReplicas(),
      readyReplicas: deployment.getReadyReplicas(),
      availableReplicas: deployment.getAvailableReplicas(),
      unavailableReplicas: deployment.getUnavailableReplicas(),
      updatedReplicas: deployment.getUpdatedReplicas(),
      strategy: deployment.getStrategy(),
      containers: deployment.getContainers(),
      labels: deployment.getLabels(),
      annotations: deployment.getAnnotations(),
      selector: deployment.getSelector(),
      conditions: deployment.getConditions(),
      healthStatus: deployment.getHealthStatus(),
      readinessPercentage: deployment.getReadinessPercentage(),
      createdAt: deployment.getCreatedAt(),
      updatedAt: deployment.getUpdatedAt(),
    };
  }
}
