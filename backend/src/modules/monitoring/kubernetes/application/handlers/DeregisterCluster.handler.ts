import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { DeregisterClusterCommand } from "../commands";
import { ClusterId } from "../../domain/value-objects";
import {
  IClusterRepository,
  CLUSTER_REPOSITORY,
} from "../../domain/repositories";

@CommandHandler(DeregisterClusterCommand)
export class DeregisterClusterHandler implements ICommandHandler<DeregisterClusterCommand> {
  constructor(
    @Inject(CLUSTER_REPOSITORY)
    private readonly clusterRepository: IClusterRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: DeregisterClusterCommand): Promise<void> {
    const clusterId = ClusterId.fromString(command.id);
    const cluster = await this.clusterRepository.findById(clusterId);

    if (!cluster) {
      throw new NotFoundException(`Cluster with ID '${command.id}' not found`);
    }

    // Verify organization ownership
    if (cluster.getOrganizationId() !== command.organizationId) {
      throw new NotFoundException(`Cluster with ID '${command.id}' not found`);
    }

    // Soft delete cluster
    await this.clusterRepository.softDelete(clusterId);

    // Publish domain events
    cluster.domainEvents.forEach((event) => this.eventBus.publish(event));
    cluster.clearEvents();
  }
}
