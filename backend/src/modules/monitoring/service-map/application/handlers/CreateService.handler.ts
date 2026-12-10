import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, BadRequestException } from "@nestjs/common";
import { CreateServiceCommand } from "../commands";
import {
  SERVICE_REPOSITORY,
  IServiceRepository,
} from "../../domain/repositories";
import { ServiceCreatedEvent } from "../../domain/events";
import { ServiceEntity } from "../../infrastructure/persistence/entities/Service.entity";

@CommandHandler(CreateServiceCommand)
export class CreateServiceHandler
  implements ICommandHandler<CreateServiceCommand>
{
  constructor(
    @Inject(SERVICE_REPOSITORY)
    private readonly serviceRepository: IServiceRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: CreateServiceCommand): Promise<ServiceEntity> {
    // Check for duplicate name within the organization
    const existing = await this.serviceRepository.findByName(
      command.organizationId,
      command.name,
    );

    if (existing) {
      throw new BadRequestException(
        `Service with name '${command.name}' already exists`,
      );
    }

    const service = await this.serviceRepository.create({
      name: command.name,
      type: command.type,
      version: command.version,
      description: command.description,
      endpoint: command.endpoint,
      namespace: command.namespace,
      environment: command.environment,
      tags: command.tags || [],
      metadata: command.metadata,
      organizationId: command.organizationId,
    });

    // Publish domain event
    this.eventBus.publish(
      new ServiceCreatedEvent(
        service.id,
        service.organizationId,
        service.name,
        service.type,
      ),
    );

    return service;
  }
}
