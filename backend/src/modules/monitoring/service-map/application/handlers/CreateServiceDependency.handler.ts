import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, BadRequestException, NotFoundException } from "@nestjs/common";
import { CreateServiceDependencyCommand } from "../commands";
import {
  SERVICE_REPOSITORY,
  IServiceRepository,
} from "../../domain/repositories";
import {
  SERVICE_DEPENDENCY_REPOSITORY,
  IServiceDependencyRepository,
} from "../../domain/repositories";
import { DependencyCreatedEvent } from "../../domain/events";
import { ServiceDependencyEntity } from "../../infrastructure/persistence/entities/ServiceDependency.entity";

@CommandHandler(CreateServiceDependencyCommand)
export class CreateServiceDependencyHandler
  implements ICommandHandler<CreateServiceDependencyCommand>
{
  constructor(
    @Inject(SERVICE_REPOSITORY)
    private readonly serviceRepository: IServiceRepository,
    @Inject(SERVICE_DEPENDENCY_REPOSITORY)
    private readonly serviceDependencyRepository: IServiceDependencyRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(
    command: CreateServiceDependencyCommand,
  ): Promise<ServiceDependencyEntity> {
    // Validate source service exists
    const sourceService = await this.serviceRepository.findById(
      command.sourceServiceId,
      command.organizationId,
    );
    if (!sourceService) {
      throw new NotFoundException(
        `Source service '${command.sourceServiceId}' not found`,
      );
    }

    // Validate target service exists
    const targetService = await this.serviceRepository.findById(
      command.targetServiceId,
      command.organizationId,
    );
    if (!targetService) {
      throw new NotFoundException(
        `Target service '${command.targetServiceId}' not found`,
      );
    }

    // Prevent self-dependency
    if (command.sourceServiceId === command.targetServiceId) {
      throw new BadRequestException("A service cannot depend on itself");
    }

    const dependency = await this.serviceDependencyRepository.create({
      sourceServiceId: command.sourceServiceId,
      targetServiceId: command.targetServiceId,
      type: command.type,
      protocol: command.protocol,
      metadata: command.metadata,
      organizationId: command.organizationId,
    });

    // Publish domain event
    this.eventBus.publish(
      new DependencyCreatedEvent(
        dependency.id,
        command.organizationId,
        command.sourceServiceId,
        command.targetServiceId,
        command.type,
      ),
    );

    return dependency;
  }
}
