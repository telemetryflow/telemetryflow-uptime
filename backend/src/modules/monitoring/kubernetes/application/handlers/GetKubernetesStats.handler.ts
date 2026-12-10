import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { CacheService } from "@/shared/cache/cache.service";
import { GetKubernetesStatsQuery } from "../queries";
import {
  KubernetesStatsResponseDto,
  ClusterStatsDto,
  NodeStatsDto,
  PodStatsDto,
  DeploymentStatsDto,
} from "../dto";
import {
  IClusterRepository,
  CLUSTER_REPOSITORY,
  INodeRepository,
  NODE_REPOSITORY,
  IPodRepository,
  POD_REPOSITORY,
  IDeploymentRepository,
  DEPLOYMENT_REPOSITORY,
} from "../../domain/repositories";
import { TrendDataDto, TimeRangeDto } from "@/shared/dto";

@QueryHandler(GetKubernetesStatsQuery)
export class GetKubernetesStatsHandler implements IQueryHandler<GetKubernetesStatsQuery> {
  constructor(
    @Inject(CLUSTER_REPOSITORY)
    private readonly clusterRepository: IClusterRepository,
    @Inject(NODE_REPOSITORY)
    private readonly nodeRepository: INodeRepository,
    @Inject(POD_REPOSITORY)
    private readonly podRepository: IPodRepository,
    @Inject(DEPLOYMENT_REPOSITORY)
    private readonly deploymentRepository: IDeploymentRepository,
    private readonly cacheService: CacheService,
  ) {}

  async execute(
    query: GetKubernetesStatsQuery,
  ): Promise<KubernetesStatsResponseDto> {
    const cacheKey = `k8s:stats:${query.organizationId}:${query.workspaceId || "all"}:${query.from || ""}:${query.to || ""}`;
    return this.cacheService.getOrSet(cacheKey, () => this.fetchStats(query), { ttl: 60 });
  }

  private async fetchStats(
    query: GetKubernetesStatsQuery,
  ): Promise<KubernetesStatsResponseDto> {
    const result = await this.clusterRepository.findAll(
      {
        organizationId: query.organizationId,
        workspaceId: query.workspaceId,
      },
      { page: 1, limit: 10000 },
    );

    let timeRange: TimeRangeDto | undefined;
    if (query.from && query.to) {
      timeRange = { from: query.from, to: query.to };
    }

    const clusterStats = new ClusterStatsDto();
    clusterStats.total = result.clusters.length;
    for (const cluster of result.clusters) {
      const provider = cluster.getProvider?.()?.getValue?.() || "unknown";
      clusterStats.byProvider[provider] =
        (clusterStats.byProvider[provider] || 0) + 1;
      const status = cluster.getStatus?.()?.toString?.() || "unknown";
      clusterStats.byStatus[status] = (clusterStats.byStatus[status] || 0) + 1;
    }

    const clusterIds = result.clusters.map((c) => c.getId().toString());
    const [nodeStats, podStats, deploymentStats] = await Promise.all([
      this.aggregateNodeStats(clusterIds),
      this.aggregatePodStats(clusterIds),
      this.aggregateDeploymentStats(clusterIds, query.organizationId),
    ]);

    return KubernetesStatsResponseDto.create({
      total: clusterStats.total,
      timestamp: new Date(),
      timeRange,
      clusters: clusterStats,
      nodes: nodeStats,
      pods: podStats,
      deployments: deploymentStats,
      resourceUsage: {
        cpuRequested: 0,
        cpuLimit: 0,
        cpuUsed: 0,
        memoryRequested: 0,
        memoryLimit: 0,
        memoryUsed: 0,
      },
      trends: {
        clusters: TrendDataDto.calculate(
          clusterStats.total,
          clusterStats.total,
        ),
        nodes: TrendDataDto.calculate(nodeStats.total, nodeStats.total),
        pods: TrendDataDto.calculate(podStats.total, podStats.total),
        deployments: TrendDataDto.calculate(
          deploymentStats.total,
          deploymentStats.total,
        ),
      },
    });
  }

  private async aggregateNodeStats(
    clusterIds: string[],
  ): Promise<NodeStatsDto> {
    const stats = new NodeStatsDto();
    await Promise.all(
      clusterIds.map(async (clusterId) => {
        const nodes = await this.nodeRepository.findByClusterId(clusterId);
        stats.total += nodes.length;
        for (const node of nodes) {
          if (node.isReady()) {
            stats.ready++;
            stats.byCondition["Ready"] = (stats.byCondition["Ready"] || 0) + 1;
          } else {
            stats.notReady++;
            stats.byCondition["NotReady"] =
              (stats.byCondition["NotReady"] || 0) + 1;
          }
        }
      }),
    );
    return stats;
  }

  private async aggregatePodStats(clusterIds: string[]): Promise<PodStatsDto> {
    const stats = new PodStatsDto();
    await Promise.all(
      clusterIds.map(async (clusterId) => {
        const result = await this.podRepository.findByClusterId(clusterId, {
          page: 1,
          limit: 50000,
        });
        stats.total += result.total;
        for (const pod of result.pods) {
          switch (pod.getPhase()) {
            case "Running":
              stats.running++;
              break;
            case "Pending":
              stats.pending++;
              break;
            case "Failed":
              stats.failed++;
              break;
            case "Succeeded":
              stats.succeeded++;
              break;
          }
          const ns = pod.getNamespaceId() || "unknown";
          stats.byNamespace[ns] = (stats.byNamespace[ns] || 0) + 1;
        }
      }),
    );
    return stats;
  }

  private async aggregateDeploymentStats(
    clusterIds: string[],
    organizationId?: string,
  ): Promise<DeploymentStatsDto> {
    const stats = new DeploymentStatsDto();
    await Promise.all(
      clusterIds.map(async (clusterId) => {
        const result = await this.deploymentRepository.findByClusterId(
          clusterId,
          { page: 1, limit: 10000 },
        );
        stats.total += result.total;
        for (const dep of result.deployments) {
          switch (dep.getHealthStatus()) {
            case "healthy":
              stats.available++;
              break;
            case "progressing":
              stats.progressing++;
              break;
            case "degraded":
            case "failed":
              stats.degraded++;
              break;
          }
        }
      }),
    );
    return stats;
  }
}
