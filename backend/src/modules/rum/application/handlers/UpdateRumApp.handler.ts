import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { UpdateRumAppCommand } from '../commands';
import { RumAppResponseDto } from '../dto';
import { RUM_APP_REPOSITORY, IRumAppRepository } from '../../domain';

@CommandHandler(UpdateRumAppCommand)
export class UpdateRumAppHandler implements ICommandHandler<UpdateRumAppCommand> {
  constructor(
    @Inject(RUM_APP_REPOSITORY)
    private readonly rumAppRepository: IRumAppRepository,
  ) {}

  async execute(command: UpdateRumAppCommand): Promise<RumAppResponseDto> {
    const app = await this.rumAppRepository.findById(
      command.id,
      command.organizationId,
    );
    if (!app) {
      throw new NotFoundException(`RUM app '${command.id}' not found`);
    }

    app.update({
      name: command.name,
      origins: command.origins,
      samplingHeadRate: command.samplingHeadRate,
    });

    await this.rumAppRepository.save(app);

    return RumAppResponseDto.fromDomain(app);
  }
}
