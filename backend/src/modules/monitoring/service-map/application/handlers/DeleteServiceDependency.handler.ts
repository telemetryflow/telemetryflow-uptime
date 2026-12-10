import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { DeleteServiceDependencyCommand } from "../commands";
import {
  SERVICE_DEPENDENCY_REPOSITORY,
  IServiceDependencyRepository,
} from "../../domain/repositories";
import { DependencyDeletedEvent } from "../../domain/events";

@CommandHandler(DeleteServiceDependencyCommand)
export class DeleteServiceDependencyHandler
  implements ICommandHandler<DeleteServiceDependencyCommand>
{
  constructor(
    @Inject(SERVICE_DEPENDENCY_REPOSITORY)
    private readonly serviceDependencyRepository: IServiceDependencyRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: DeleteServiceDependencyCommand): Promise<void> {
    // Find all dependencies for the organization to locate the specific one
    const dependencies = await this.serviceDependencyRepository.findAll(
      command.organizationId,
    );
    const dependency = dependencies.find((d) => d.id === command.id);

    if (!dependency) {
      throw new NotFoundException("Service dependency not found");
    }

    await this.serviceDependencyRepository.delete(command.id);

    // Publish domain event
    this.eventBus.publish(
      new DependencyDeletedEvent(
        command.id,
        command.organizationId,
        dependency.sourceServiceId,
        dependency.targetServiceId,
      ),
    );
  }
}
