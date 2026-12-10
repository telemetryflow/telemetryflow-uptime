import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListPodsQuery } from "../queries";
import { PodListResponseDto, PodResponseDto } from "../dto";
import { IPodRepository, POD_REPOSITORY } from "../../domain/repositories";

@QueryHandler(ListPodsQuery)
export class ListPodsHandler implements IQueryHandler<ListPodsQuery> {
  constructor(
    @Inject(POD_REPOSITORY)
    private readonly podRepository: IPodRepository,
  ) {}

  async execute(query: ListPodsQuery): Promise<PodListResponseDto> {
    const result = await this.podRepository.findAll(
      {
        clusterId: query.clusterId,
        namespaceId: query.namespaceId,
        nodeId: query.nodeId,
        phase: query.phase,
        name: query.name,
      },
      {
        page: query.page,
        limit: query.limit,
      },
    );

    const pods: PodResponseDto[] = result.pods.map((pod) => ({
      id: pod.getId(),
      clusterId: pod.getClusterId(),
      namespaceId: pod.getNamespaceId(),
      nodeId: pod.getNodeId(),
      name: pod.getName(),
      uid: pod.getUid(),
      phase: pod.getPhase(),
      ip: pod.getIp(),
      qosClass: pod.getQosClass(),
      restartCount: pod.getRestartCount(),
      startTime: pod.getStartTime(),
      containers: pod.getContainers(),
      labels: pod.getLabels(),
      annotations: pod.getAnnotations(),
      conditions: pod.getConditions(),
      createdAt: pod.getCreatedAt(),
      updatedAt: pod.getUpdatedAt(),
    }));

    return {
      pods,
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    };
  }
}
