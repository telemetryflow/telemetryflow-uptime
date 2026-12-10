import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { DeleteConnectionCommand } from "../commands";
import {
  NETWORK_CONNECTION_REPOSITORY,
  INetworkConnectionRepository,
} from "../../domain/repositories";
import { ConnectionDeletedEvent } from "../../domain/events";

@CommandHandler(DeleteConnectionCommand)
export class DeleteConnectionHandler implements ICommandHandler<DeleteConnectionCommand> {
  constructor(
    @Inject(NETWORK_CONNECTION_REPOSITORY)
    private readonly connectionRepository: INetworkConnectionRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: DeleteConnectionCommand): Promise<void> {
    const existing = await this.connectionRepository.findById(command.id);

    if (!existing) {
      throw new NotFoundException("Network connection not found");
    }

    if (existing.organizationId !== command.organizationId) {
      throw new NotFoundException("Network connection not found");
    }

    await this.connectionRepository.delete(command.id);

    // Publish domain event
    this.eventBus.publish(
      new ConnectionDeletedEvent(
        command.id,
        command.organizationId,
        existing.sourceNodeId,
        existing.targetNodeId,
      ),
    );
  }
}
