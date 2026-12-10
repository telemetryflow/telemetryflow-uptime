import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import {
  Inject,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { UpdateServiceCommand } from "../commands";
import {
  SERVICE_REPOSITORY,
  IServiceRepository,
} from "../../domain/repositories";
import { ServiceUpdatedEvent } from "../../domain/events";
import { ServiceEntity } from "../../infrastructure/persistence/entities/Service.entity";

@CommandHandler(UpdateServiceCommand)
export class UpdateServiceHandler
  implements ICommandHandler<UpdateServiceCommand>
{
  constructor(
    @Inject(SERVICE_REPOSITORY)
    private readonly serviceRepository: IServiceRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: UpdateServiceCommand): Promise<ServiceEntity> {
    const existing = await this.serviceRepository.findById(
      command.id,
      command.organizationId,
    );

    if (!existing) {
      throw new NotFoundException("Service not found");
    }

    // Check for duplicate name if name is being changed
    if (command.name && command.name !== existing.name) {
      const duplicate = await this.serviceRepository.findByName(
        command.organizationId,
        command.name,
      );

      if (duplicate) {
        throw new BadRequestException(
          `Service with name '${command.name}' already exists`,
        );
      }
    }

    const updateData: Partial<ServiceEntity> = {};
    const updatedFields: string[] = [];

    if (command.name !== undefined) {
      updateData.name = command.name;
      updatedFields.push("name");
    }
    if (command.type !== undefined) {
      updateData.type = command.type;
      updatedFields.push("type");
    }
    if (command.version !== undefined) {
      updateData.version = command.version;
      updatedFields.push("version");
    }
    if (command.description !== undefined) {
      updateData.description = command.description;
      updatedFields.push("description");
    }
    if (command.endpoint !== undefined) {
      updateData.endpoint = command.endpoint;
      updatedFields.push("endpoint");
    }
    if (command.namespace !== undefined) {
      updateData.namespace = command.namespace;
      updatedFields.push("namespace");
    }
    if (command.environment !== undefined) {
      updateData.environment = command.environment;
      updatedFields.push("environment");
    }
    if (command.tags !== undefined) {
      updateData.tags = command.tags;
      updatedFields.push("tags");
    }
    if (command.metadata !== undefined) {
      updateData.metadata = command.metadata;
      updatedFields.push("metadata");
    }

    updateData.organizationId = command.organizationId;

    const updated = await this.serviceRepository.update(
      command.id,
      updateData,
    );

    // Publish domain event
    this.eventBus.publish(
      new ServiceUpdatedEvent(
        command.id,
        command.organizationId,
        updatedFields,
      ),
    );

    return updated;
  }
}
