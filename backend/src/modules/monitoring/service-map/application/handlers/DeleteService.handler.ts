import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { DeleteServiceCommand } from "../commands";
import {
  SERVICE_REPOSITORY,
  IServiceRepository,
} from "../../domain/repositories";
import {
  SERVICE_DEPENDENCY_REPOSITORY,
  IServiceDependencyRepository,
} from "../../domain/repositories";
import { ServiceDeletedEvent } from "../../domain/events";

@CommandHandler(DeleteServiceCommand)
export class DeleteServiceHandler
  implements ICommandHandler<DeleteServiceCommand>
{
  constructor(
    @Inject(SERVICE_REPOSITORY)
    private readonly serviceRepository: IServiceRepository,
    @Inject(SERVICE_DEPENDENCY_REPOSITORY)
    private readonly serviceDependencyRepository: IServiceDependencyRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: DeleteServiceCommand): Promise<void> {
    const service = await this.serviceRepository.findById(
      command.id,
      command.organizationId,
    );

    if (!service) {
      throw new NotFoundException("Service not found");
    }

    // Delete all dependencies associated with this service
    const dependencies = await this.serviceDependencyRepository.findByServiceId(
      command.id,
    );
    for (const dependency of dependencies) {
      await this.serviceDependencyRepository.delete(dependency.id);
    }

    await this.serviceRepository.delete(command.id);

    // Publish domain event
    this.eventBus.publish(
      new ServiceDeletedEvent(
        command.id,
        command.organizationId,
        service.name,
      ),
    );
  }
}
