import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetPodDetailQuery } from "../queries/GetPodDetail.query";
import {
  IPodRepository,
  POD_REPOSITORY,
  INamespaceRepository,
  NAMESPACE_REPOSITORY,
  IClusterRepository,
  CLUSTER_REPOSITORY,
} from "../../domain/repositories";
import { ClusterId } from "../../domain/value-objects";
import {
  ClickHouseService,
} from "@/shared/clickhouse/clickhouse.service";

@QueryHandler(GetPodDetailQuery)
export class GetPodDetailHandler implements IQueryHandler<GetPodDetailQuery> {
  constructor(
    @Inject(POD_REPOSITORY) private readonly podRepo: IPodRepository,
    @Inject(NAMESPACE_REPOSITORY) private readonly nsRepo: INamespaceRepository,
    @Inject(CLUSTER_REPOSITORY) private readonly clusterRepo: IClusterRepository,
    private readonly clickhouse: ClickHouseService,
  ) {}

  async execute(query: GetPodDetailQuery) {
    // Tenant isolation: the cluster must belong to the caller's organization,
    // otherwise cluster-scoped pod/event lookups below would leak cross-org.
    const cluster = await this.clusterRepo.findById(
      ClusterId.fromString(query.clusterId),
    );
    if (!cluster || cluster.getOrganizationId() !== query.organizationId) {
      throw new NotFoundException(`Pod ${query.podId} not found`);
    }

    const { pods } = await this.podRepo.findAll(
      { clusterId: query.clusterId },
      { page: 1, limit: 10000 },
    );
    const pod = pods.find((p) => p.getId() === query.podId);
    if (!pod) throw new NotFoundException(`Pod ${query.podId} not found`);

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
            AND involved_kind = 'Pod'
            AND involved_name = {podName:String}
          ORDER BY last_timestamp DESC
          LIMIT 50`,
        query_params: {
          clusterId: query.clusterId,
          organizationId: query.organizationId,
          podName: pod.getName(),
        },
        format: "JSONEachRow",
      });
      events = await result.json();
    } catch {
      // Events are best-effort
    }

    // Resolve namespace name from ID
    let namespaceName = "";
    const nsId = pod.getNamespaceId();
    if (nsId) {
      try {
        const namespaces = await this.nsRepo.findByClusterId(query.clusterId);
        const ns = namespaces.find((n) => n.getId().toString() === nsId);
        namespaceName = ns?.getName() ?? "";
      } catch {
        // Best-effort
      }
    }

    return {
      id: pod.getId(),
      clusterId: pod.getClusterId(),
      namespaceId: pod.getNamespaceId(),
      namespace: namespaceName,
      nodeId: pod.getNodeId(),
      name: pod.getName(),
      phase: pod.getPhase(),
      ip: pod.getIp(),
      qosClass: pod.getQosClass(),
      restartCount: pod.getRestartCount(),
      startTime: pod.getStartTime(),
      containers: pod.getContainers(),
      labels: pod.getLabels(),
      annotations: pod.getAnnotations(),
      conditions: pod.getConditions(),
      // Describe-level fields
      tolerations: pod.getTolerations(),
      volumes: pod.getVolumes(),
      initContainers: pod.getInitContainers(),
      ownerKind: pod.getOwnerKind(),
      ownerName: pod.getOwnerName(),
      serviceAccount: pod.getServiceAccount(),
      priority: pod.getPriority(),
      priorityClass: pod.getPriorityClass(),
      dnsPolicy: pod.getDnsPolicy(),
      hostNetwork: pod.getHostNetwork(),
      nodeSelector: pod.getNodeSelector(),
      createdAt: pod.getCreatedAt(),
      updatedAt: pod.getUpdatedAt(),
      events,
    };
  }
}
