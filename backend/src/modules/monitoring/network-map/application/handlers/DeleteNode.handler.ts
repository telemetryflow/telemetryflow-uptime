import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { DeleteNodeCommand } from "../commands";
import {
  NETWORK_NODE_REPOSITORY,
  INetworkNodeRepository,
} from "../../domain/repositories";
import {
  NETWORK_CONNECTION_REPOSITORY,
  INetworkConnectionRepository,
} from "../../domain/repositories";
import { NodeDeletedEvent } from "../../domain/events";

@CommandHandler(DeleteNodeCommand)
export class DeleteNodeHandler implements ICommandHandler<DeleteNodeCommand> {
  constructor(
    @Inject(NETWORK_NODE_REPOSITORY)
    private readonly nodeRepository: INetworkNodeRepository,
    @Inject(NETWORK_CONNECTION_REPOSITORY)
    private readonly connectionRepository: INetworkConnectionRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: DeleteNodeCommand): Promise<void> {
    const existing = await this.nodeRepository.findById(command.id);

    if (!existing) {
      throw new NotFoundException("Network node not found");
    }

    if (existing.organizationId !== command.organizationId) {
      throw new NotFoundException("Network node not found");
    }

    // Delete associated connections
    const connections = await this.connectionRepository.findByNodeId(
      command.id,
    );
    for (const connection of connections) {
      await this.connectionRepository.delete(connection.id);
    }

    await this.nodeRepository.delete(command.id);

    // Publish domain event
    this.eventBus.publish(
      new NodeDeletedEvent(command.id, command.organizationId),
    );
  }
}
