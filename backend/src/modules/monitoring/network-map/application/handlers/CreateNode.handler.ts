import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, BadRequestException } from "@nestjs/common";
import { CreateNodeCommand } from "../commands";
import {
  NETWORK_NODE_REPOSITORY,
  INetworkNodeRepository,
} from "../../domain/repositories";
import { NodeCreatedEvent } from "../../domain/events";
import { NetworkNodeStatus } from "../../domain/aggregates/NetworkNode";
import { NetworkNodeEntity } from "../../infrastructure/persistence/entities/NetworkNode.entity";

@CommandHandler(CreateNodeCommand)
export class CreateNodeHandler implements ICommandHandler<CreateNodeCommand> {
  constructor(
    @Inject(NETWORK_NODE_REPOSITORY)
    private readonly nodeRepository: INetworkNodeRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: CreateNodeCommand): Promise<NetworkNodeEntity> {
    // Check for duplicate name within organization
    const existing = await this.nodeRepository.findByName(
      command.organizationId,
      command.name,
    );

    if (existing) {
      throw new BadRequestException(
        `Network node with name '${command.name}' already exists`,
      );
    }

    const node = await this.nodeRepository.create({
      organizationId: command.organizationId,
      name: command.name,
      type: command.type,
      status: command.status ?? NetworkNodeStatus.UNKNOWN,
      ipAddress: command.ipAddress,
      hostname: command.hostname,
      port: command.port,
      namespace: command.namespace,
      cluster: command.cluster,
      region: command.region,
      zone: command.zone,
      tags: command.tags ?? [],
      metadata: command.metadata,
    });

    // Publish domain event
    this.eventBus.publish(
      new NodeCreatedEvent(
        node.id,
        node.organizationId,
        node.name,
        node.type,
        node.status,
        node.ipAddress,
        node.hostname,
        node.region,
      ),
    );

    return node;
  }
}
