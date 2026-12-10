import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { ListDeploymentsQuery } from "../queries";
import { DeploymentListResponseDto, DeploymentResponseDto } from "../dto";
import {
  IDeploymentRepository,
  DEPLOYMENT_REPOSITORY,
} from "../../domain/repositories";

@QueryHandler(ListDeploymentsQuery)
export class ListDeploymentsHandler implements IQueryHandler<ListDeploymentsQuery> {
  constructor(
    @Inject(DEPLOYMENT_REPOSITORY)
    private readonly deploymentRepository: IDeploymentRepository,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async execute(
    query: ListDeploymentsQuery,
  ): Promise<DeploymentListResponseDto> {
    const result = await this.deploymentRepository.findAll(
      {
        clusterId: query.clusterId,
        organizationId: query.organizationId,
        namespaceId: query.namespaceId,
        name: query.name,
        status: query.status,
      },
      {
        page: query.page,
        limit: query.limit,
      },
    );

    // Batch resolve namespace IDs → names in a single query
    const namespaceIds = [
      ...new Set(
        result.deployments.map((d) => d.getNamespaceId()).filter(Boolean),
      ),
    ];
    const namespaceMap: Record<string, string> = {};
    if (namespaceIds.length > 0) {
      const nsRows: Array<{ id: string; name: string }> =
        await this.dataSource.query(
          `SELECT id, name FROM kubernetes_namespaces WHERE id = ANY($1::uuid[])`,
          [namespaceIds],
        );
      for (const row of nsRows) {
        namespaceMap[row.id] = row.name;
      }
    }

    const deployments: DeploymentResponseDto[] = result.deployments.map(
      (deployment) => {
        const nsId = deployment.getNamespaceId();
        return {
          id: deployment.getId(),
          clusterId: deployment.getClusterId(),
          namespaceId: nsId,
          namespaceName: namespaceMap[nsId] ?? nsId ?? "",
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
      },
    );

    return {
      deployments,
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    };
  }
}
