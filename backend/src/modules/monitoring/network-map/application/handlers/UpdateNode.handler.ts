import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, NotFoundException, BadRequestException } from "@nestjs/common";
import { UpdateNodeCommand } from "../commands";
import {
  NETWORK_NODE_REPOSITORY,
  INetworkNodeRepository,
} from "../../domain/repositories";
import { NodeUpdatedEvent } from "../../domain/events";
import { NetworkNodeEntity } from "../../infrastructure/persistence/entities/NetworkNode.entity";

@CommandHandler(UpdateNodeCommand)
export class UpdateNodeHandler implements ICommandHandler<UpdateNodeCommand> {
  constructor(
    @Inject(NETWORK_NODE_REPOSITORY)
    private readonly nodeRepository: INetworkNodeRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: UpdateNodeCommand): Promise<NetworkNodeEntity> {
    const existing = await this.nodeRepository.findById(command.id);

    if (!existing) {
      throw new NotFoundException("Network node not found");
    }

    if (existing.organizationId !== command.organizationId) {
      throw new NotFoundException("Network node not found");
    }

    // Check for duplicate name if name is being changed
    if (command.name && command.name !== existing.name) {
      const duplicate = await this.nodeRepository.findByName(
        command.organizationId,
        command.name,
      );

      if (duplicate) {
        throw new BadRequestException(
          `Network node with name '${command.name}' already exists`,
        );
      }
    }

    // Build update data with only provided fields
    const updateData: Partial<NetworkNodeEntity> = {};
    const updatedFields: string[] = [];

    if (command.name !== undefined) {
      updateData.name = command.name;
      updatedFields.push("name");
    }
    if (command.type !== undefined) {
      updateData.type = command.type;
      updatedFields.push("type");
    }
    if (command.ipAddress !== undefined) {
      updateData.ipAddress = command.ipAddress;
      updatedFields.push("ipAddress");
    }
    if (command.hostname !== undefined) {
      updateData.hostname = command.hostname;
      updatedFields.push("hostname");
    }
    if (command.port !== undefined) {
      updateData.port = command.port;
      updatedFields.push("port");
    }
    if (command.namespace !== undefined) {
      updateData.namespace = command.namespace;
      updatedFields.push("namespace");
    }
    if (command.cluster !== undefined) {
      updateData.cluster = command.cluster;
      updatedFields.push("cluster");
    }
    if (command.region !== undefined) {
      updateData.region = command.region;
      updatedFields.push("region");
    }
    if (command.zone !== undefined) {
      updateData.zone = command.zone;
      updatedFields.push("zone");
    }
    if (command.status !== undefined) {
      updateData.status = command.status;
      updatedFields.push("status");
    }
    if (command.tags !== undefined) {
      updateData.tags = command.tags;
      updatedFields.push("tags");
    }
    if (command.metadata !== undefined) {
      updateData.metadata = command.metadata;
      updatedFields.push("metadata");
    }

    const node = await this.nodeRepository.update(command.id, updateData);

    // Publish domain event
    this.eventBus.publish(
      new NodeUpdatedEvent(node.id, node.organizationId, updatedFields),
    );

    return node;
  }
}
