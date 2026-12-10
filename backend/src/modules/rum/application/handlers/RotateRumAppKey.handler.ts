import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { RotateRumAppKeyCommand } from '../commands';
import { RumAppResponseDto } from '../dto';
import { RUM_APP_REPOSITORY, IRumAppRepository } from '../../domain';

@CommandHandler(RotateRumAppKeyCommand)
export class RotateRumAppKeyHandler
  implements ICommandHandler<RotateRumAppKeyCommand>
{
  constructor(
    @Inject(RUM_APP_REPOSITORY)
    private readonly rumAppRepository: IRumAppRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: RotateRumAppKeyCommand): Promise<RumAppResponseDto> {
    const app = await this.rumAppRepository.findById(
      command.id,
      command.organizationId,
    );
    if (!app) {
      throw new NotFoundException(`RUM app '${command.id}' not found`);
    }

    app.rotateKey(command.rotatedBy);

    await this.rumAppRepository.save(app);

    for (const event of app.domainEvents) {
      this.eventBus.publish(event);
    }
    app.clearEvents();

    return RumAppResponseDto.fromDomain(app);
  }
}
