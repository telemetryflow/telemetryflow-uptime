import { ICommandHandler, CommandHandler } from '@nestjs/cqrs';
import { Injectable, NotFoundException } from '@nestjs/common';
import { DeleteNotificationChannelCommand } from '../commands/DeleteNotificationChannel.command';
import { NotificationChannelRepository } from '../../infrastructure/repositories/NotificationChannelRepository';

@CommandHandler(DeleteNotificationChannelCommand)
@Injectable()
export class DeleteNotificationChannelHandler
  implements ICommandHandler<DeleteNotificationChannelCommand>
{
  constructor(
    private readonly channelRepository: NotificationChannelRepository,
  ) {}

  async execute(command: DeleteNotificationChannelCommand): Promise<void> {
    const existing = await this.channelRepository.findById(command.id);

    if (!existing || existing.organizationId !== command.organizationId) {
      throw new NotFoundException(
        `Notification channel '${command.id}' not found`,
      );
    }

    await this.channelRepository.delete(command.id);
  }
}
