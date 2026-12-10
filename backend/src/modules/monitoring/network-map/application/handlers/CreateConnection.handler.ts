import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, BadRequestException, NotFoundException } from "@nestjs/common";
import { CreateConnectionCommand } from "../commands";
import {
  NETWORK_NODE_REPOSITORY,
  INetworkNodeRepository,
  NETWORK_CONNECTION_REPOSITORY,
  INetworkConnectionRepository,
} from "../../domain/repositories";
import { ConnectionCreatedEvent } from "../../domain/events";
import { NetworkConnectionEntity } from "../../infrastructure/persistence/entities/NetworkConnection.entity";

@CommandHandler(CreateConnectionCommand)
export class CreateConnectionHandler implements ICommandHandler<CreateConnectionCommand> {
  constructor(
    @Inject(NETWORK_NODE_REPOSITORY)
    private readonly nodeRepository: INetworkNodeRepository,
    @Inject(NETWORK_CONNECTION_REPOSITORY)
    private readonly connectionRepository: INetworkConnectionRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(
    command: CreateConnectionCommand,
  ): Promise<NetworkConnectionEntity> {
    // Validate source node exists
    const sourceNode = await this.nodeRepository.findById(command.sourceNodeId);
    if (!sourceNode) {
      throw new NotFoundException(
        `Source node '${command.sourceNodeId}' not found`,
      );
    }

    // Validate target node exists
    const targetNode = await this.nodeRepository.findById(command.targetNodeId);
    if (!targetNode) {
      throw new NotFoundException(
        `Target node '${command.targetNodeId}' not found`,
      );
    }

    // Validate nodes belong to the same organization
    if (
      sourceNode.organizationId !== command.organizationId ||
      targetNode.organizationId !== command.organizationId
    ) {
      throw new BadRequestException(
        "Both nodes must belong to the same organization",
      );
    }

    // Prevent self-connections
    if (command.sourceNodeId === command.targetNodeId) {
      throw new BadRequestException(
        "Cannot create a connection to the same node",
      );
    }

    const connection = await this.connectionRepository.create({
      organizationId: command.organizationId,
      sourceNodeId: command.sourceNodeId,
      targetNodeId: command.targetNodeId,
      type: command.type,
      sourcePort: command.sourcePort,
      targetPort: command.targetPort,
      protocol: command.protocol,
      bandwidth: command.bandwidth,
      metadata: command.metadata,
    });

    // Publish domain event
    this.eventBus.publish(
      new ConnectionCreatedEvent(
        connection.id,
        connection.organizationId,
        connection.sourceNodeId,
        connection.targetNodeId,
        connection.type,
        connection.protocol,
      ),
    );

    return connection;
  }
}
