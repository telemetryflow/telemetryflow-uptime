import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { ConflictException, Inject } from '@nestjs/common';
import { CreateRumAppCommand } from '../commands';
import { RumAppResponseDto } from '../dto';
import { RumApp, RUM_APP_REPOSITORY, IRumAppRepository } from '../../domain';

@CommandHandler(CreateRumAppCommand)
export class CreateRumAppHandler implements ICommandHandler<CreateRumAppCommand> {
  constructor(
    @Inject(RUM_APP_REPOSITORY)
    private readonly rumAppRepository: IRumAppRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: CreateRumAppCommand): Promise<RumAppResponseDto> {
    const exists = await this.rumAppRepository.existsByName(
      command.organizationId,
      command.name,
    );
    if (exists) {
      throw new ConflictException(
        `RUM app with name '${command.name}' already exists`,
      );
    }

    const app = RumApp.create({
      organizationId: command.organizationId,
      name: command.name,
      origins: command.origins,
      samplingHeadRate: command.samplingHeadRate,
      createdBy: command.createdBy,
    });

    await this.rumAppRepository.save(app);

    for (const event of app.domainEvents) {
      this.eventBus.publish(event);
    }
    app.clearEvents();

    return RumAppResponseDto.fromDomain(app);
  }
}
