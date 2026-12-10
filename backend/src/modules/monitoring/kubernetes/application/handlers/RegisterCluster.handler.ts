import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, ConflictException } from "@nestjs/common";
import { RegisterClusterCommand } from "../commands";
import { KubernetesCluster } from "../../domain/aggregates";
import {
  IClusterRepository,
  CLUSTER_REPOSITORY,
} from "../../domain/repositories";

@CommandHandler(RegisterClusterCommand)
export class RegisterClusterHandler implements ICommandHandler<RegisterClusterCommand> {
  constructor(
    @Inject(CLUSTER_REPOSITORY)
    private readonly clusterRepository: IClusterRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: RegisterClusterCommand): Promise<string> {
    // Check if cluster with same name exists in organization
    const existing = await this.clusterRepository.findByName(
      command.name,
      command.organizationId,
    );
    if (existing) {
      throw new ConflictException(
        `Cluster with name '${command.name}' already exists`,
      );
    }

    // Create cluster
    const cluster = KubernetesCluster.create({
      name: command.name,
      displayName: command.displayName,
      apiServerUrl: command.apiServerUrl,
      version: command.version,
      provider: command.provider || "self-managed",
      region: command.region,
      labels: command.labels,
      annotations: command.annotations,
      organizationId: command.organizationId,
      workspaceId: command.workspaceId,
      tenantId: command.tenantId,
      apiKeyId: command.apiKeyId,
    });

    // Save cluster
    await this.clusterRepository.save(cluster);

    // Publish domain events
    cluster.domainEvents.forEach((event) => this.eventBus.publish(event));
    cluster.clearEvents();

    return cluster.getId().getValue();
  }
}
