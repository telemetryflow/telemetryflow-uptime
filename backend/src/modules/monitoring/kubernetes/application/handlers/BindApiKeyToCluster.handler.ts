import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { BindApiKeyToClusterCommand } from "../commands/BindApiKeyToCluster.command";
import { ClusterId } from "../../domain/value-objects";
import {
  IClusterRepository,
  CLUSTER_REPOSITORY,
} from "../../domain/repositories";

export interface BindApiKeyToClusterResult {
  clusterId: string;
  apiKeyId: string | null;
}

@CommandHandler(BindApiKeyToClusterCommand)
export class BindApiKeyToClusterHandler implements ICommandHandler<BindApiKeyToClusterCommand> {
  constructor(
    @Inject(CLUSTER_REPOSITORY)
    private readonly clusterRepository: IClusterRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(
    command: BindApiKeyToClusterCommand,
  ): Promise<BindApiKeyToClusterResult> {
    const clusterId = ClusterId.fromString(command.clusterId);
    const cluster = await this.clusterRepository.findById(clusterId);

    if (!cluster) {
      throw new NotFoundException(
        `Cluster with ID '${command.clusterId}' not found`,
      );
    }

    if (cluster.getOrganizationId() !== command.organizationId) {
      throw new NotFoundException(
        `Cluster with ID '${command.clusterId}' not found`,
      );
    }

    cluster.bindApiKey(command.apiKeyId);
    await this.clusterRepository.save(cluster);
    cluster.domainEvents.forEach((event) => this.eventBus.publish(event));
    cluster.clearEvents();

    return {
      clusterId: cluster.getId().getValue(),
      apiKeyId: cluster.getApiKeyId() ?? null,
    };
  }
}
