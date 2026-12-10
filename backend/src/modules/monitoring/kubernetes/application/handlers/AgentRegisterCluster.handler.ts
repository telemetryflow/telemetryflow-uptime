import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { AgentRegisterClusterCommand } from "../commands/AgentRegisterCluster.command";
import { KubernetesCluster } from "../../domain/aggregates";
import {
  IClusterRepository,
  CLUSTER_REPOSITORY,
} from "../../domain/repositories";

export interface AgentRegisterClusterResult {
  id: string;
  name: string;
  isNew: boolean;
}

@CommandHandler(AgentRegisterClusterCommand)
export class AgentRegisterClusterHandler implements ICommandHandler<AgentRegisterClusterCommand> {
  constructor(
    @Inject(CLUSTER_REPOSITORY)
    private readonly clusterRepository: IClusterRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(
    command: AgentRegisterClusterCommand,
  ): Promise<AgentRegisterClusterResult> {
    // Find-or-create: return existing cluster if name already registered in this org
    const existing = await this.clusterRepository.findByName(
      command.name,
      command.organizationId,
    );
    if (existing) {
      // Auto-bind the API key if the cluster has no key yet (or if the calling key differs)
      if (command.apiKeyId && existing.getApiKeyId() !== command.apiKeyId) {
        existing.bindApiKey(command.apiKeyId);
        await this.clusterRepository.save(existing);
        existing.domainEvents.forEach((event) => this.eventBus.publish(event));
        existing.clearEvents();
      }
      return {
        id: existing.getId().getValue(),
        name: existing.getName(),
        isNew: false,
      };
    }

    // New cluster — bind the API key that authenticated this request
    const cluster = KubernetesCluster.create({
      name: command.name,
      displayName: command.displayName || command.name,
      apiServerUrl: command.apiServerUrl,
      version: command.version,
      provider: command.provider || "self-managed",
      region: command.region,
      labels: command.labels || {},
      annotations: {},
      organizationId: command.organizationId,
      workspaceId: command.workspaceId,
      tenantId: command.tenantId,
      apiKeyId: command.apiKeyId,
    });

    await this.clusterRepository.save(cluster);
    cluster.domainEvents.forEach((event) => this.eventBus.publish(event));
    cluster.clearEvents();

    return {
      id: cluster.getId().getValue(),
      name: cluster.getName(),
      isNew: true,
    };
  }
}
