import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { UpdateClusterCommand } from "../commands";
import { ClusterId } from "../../domain/value-objects";
import {
  IClusterRepository,
  CLUSTER_REPOSITORY,
} from "../../domain/repositories";

@CommandHandler(UpdateClusterCommand)
export class UpdateClusterHandler implements ICommandHandler<UpdateClusterCommand> {
  constructor(
    @Inject(CLUSTER_REPOSITORY)
    private readonly clusterRepository: IClusterRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: UpdateClusterCommand): Promise<void> {
    const clusterId = ClusterId.fromString(command.id);
    const cluster = await this.clusterRepository.findById(clusterId);

    if (!cluster) {
      throw new NotFoundException(`Cluster with ID '${command.id}' not found`);
    }

    // Verify organization ownership
    if (cluster.getOrganizationId() !== command.organizationId) {
      throw new NotFoundException(`Cluster with ID '${command.id}' not found`);
    }

    // Update cluster metadata
    cluster.update({
      name: command.name,
      displayName: command.displayName,
      apiServerUrl: command.apiServerUrl,
      version: command.version,
      region: command.region,
      labels: command.labels,
      annotations: command.annotations,
    });

    // Rebind API key if provided (null = unbind)
    if (command.apiKeyId !== undefined) {
      cluster.bindApiKey(command.apiKeyId);
    }

    // Save cluster
    await this.clusterRepository.save(cluster);

    // Publish domain events
    cluster.domainEvents.forEach((event) => this.eventBus.publish(event));
    cluster.clearEvents();
  }
}
