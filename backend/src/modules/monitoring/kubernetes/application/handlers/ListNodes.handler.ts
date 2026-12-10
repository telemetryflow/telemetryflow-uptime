import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListNodesQuery } from "../queries";
import { NodeResponseDto } from "../dto";
import { INodeRepository, NODE_REPOSITORY } from "../../domain/repositories";

@QueryHandler(ListNodesQuery)
export class ListNodesHandler implements IQueryHandler<ListNodesQuery> {
  constructor(
    @Inject(NODE_REPOSITORY)
    private readonly nodeRepository: INodeRepository,
  ) {}

  async execute(query: ListNodesQuery): Promise<NodeResponseDto[]> {
    const nodes = await this.nodeRepository.findAll({
      clusterId: query.clusterId,
      status: query.status,
      name: query.name,
    });

    return nodes.map((node) => ({
      id: node.getId(),
      clusterId: node.getClusterId(),
      name: node.getName(),
      uid: node.getUid(),
      status: node.getStatus(),
      roles: node.getRoles(),
      kubernetesVersion: node.getKubernetesVersion(),
      osImage: node.getOsImage(),
      containerRuntime: node.getContainerRuntime(),
      cpuCapacity: node.getCpuCapacity(),
      memoryCapacity: node.getMemoryCapacity(),
      podCapacity: node.getPodCapacity(),
      labels: node.getLabels(),
      annotations: node.getAnnotations(),
      conditions: node.getConditions(),
      createdAt: node.getCreatedAt(),
      updatedAt: node.getUpdatedAt(),
    }));
  }
}
