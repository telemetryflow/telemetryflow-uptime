import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetNodeDetailQuery } from "../queries/GetNodeDetail.query";
import {
  INodeRepository,
  NODE_REPOSITORY,
  IClusterRepository,
  CLUSTER_REPOSITORY,
} from "../../domain/repositories";
import { ClusterId } from "../../domain/value-objects";
import {
  ClickHouseService,
} from "@/shared/clickhouse/clickhouse.service";

@QueryHandler(GetNodeDetailQuery)
export class GetNodeDetailHandler implements IQueryHandler<GetNodeDetailQuery> {
  constructor(
    @Inject(NODE_REPOSITORY) private readonly nodeRepo: INodeRepository,
    @Inject(CLUSTER_REPOSITORY) private readonly clusterRepo: IClusterRepository,
    private readonly clickhouse: ClickHouseService,
  ) {}

  async execute(query: GetNodeDetailQuery) {
    // Tenant isolation: the cluster must belong to the caller's organization,
    // otherwise cluster-scoped node/event lookups below would leak cross-org.
    const cluster = await this.clusterRepo.findById(
      ClusterId.fromString(query.clusterId),
    );
    if (!cluster || cluster.getOrganizationId() !== query.organizationId) {
      throw new NotFoundException(`Node ${query.nodeId} not found`);
    }

    const nodes = await this.nodeRepo.findByClusterId(query.clusterId);
    const node = nodes.find((n) => n.getId() === query.nodeId);
    if (!node) throw new NotFoundException(`Node ${query.nodeId} not found`);

    // Query related events from ClickHouse
    let events: any[] = [];
    try {
      const table = this.clickhouse.qualifyTable("kubernetes_events");
      const result = await this.clickhouse.getClient().query({
        query: `
          SELECT type, reason, message, source, namespace, count,
                 toString(first_timestamp) AS first_timestamp,
                 toString(last_timestamp) AS last_timestamp
          FROM ${table}
          WHERE cluster_id = {clusterId:String}
            AND organization_id = {organizationId:String}
            AND involved_kind = 'Node'
            AND involved_name = {nodeName:String}
          ORDER BY last_timestamp DESC
          LIMIT 50`,
        query_params: {
          clusterId: query.clusterId,
          organizationId: query.organizationId,
          nodeName: node.getName(),
        },
        format: "JSONEachRow",
      });
      events = await result.json();
    } catch {
      // Events are best-effort
    }

    return {
      id: node.getId(),
      clusterId: node.getClusterId(),
      name: node.getName(),
      status: node.getStatus(),
      roles: node.getRoles(),
      kubernetesVersion: node.getKubernetesVersion(),
      osImage: node.getOsImage(),
      containerRuntime: node.getContainerRuntime(),
      cpuCapacity: node.getCpuCapacity(),
      memoryCapacity: node.getMemoryCapacity(),
      podCapacity: node.getPodCapacity(),
      internalIp: node.getInternalIp(),
      labels: node.getLabels(),
      annotations: node.getAnnotations(),
      conditions: node.getConditions(),
      // Describe-level fields
      taints: node.getTaints(),
      cpuAllocatable: node.getCpuAllocatable(),
      memoryAllocatable: node.getMemoryAllocatable(),
      externalIp: node.getExternalIp(),
      architecture: node.getArchitecture(),
      images: node.getImages(),
      addresses: node.getAddresses(),
      systemInfo: node.getSystemInfo(),
      createdAt: node.getCreatedAt(),
      updatedAt: node.getUpdatedAt(),
      events,
    };
  }
}
