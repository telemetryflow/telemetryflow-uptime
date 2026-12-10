import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { DeleteRumAppCommand } from '../commands';
import { RUM_APP_REPOSITORY, IRumAppRepository } from '../../domain';

@CommandHandler(DeleteRumAppCommand)
export class DeleteRumAppHandler implements ICommandHandler<DeleteRumAppCommand> {
  constructor(
    @Inject(RUM_APP_REPOSITORY)
    private readonly rumAppRepository: IRumAppRepository,
  ) {}

  async execute(command: DeleteRumAppCommand): Promise<void> {
    const app = await this.rumAppRepository.findById(
      command.id,
      command.organizationId,
    );
    if (!app) {
      throw new NotFoundException(`RUM app '${command.id}' not found`);
    }

    await this.rumAppRepository.softDelete(command.id, command.organizationId);
  }
}
