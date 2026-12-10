import { maskChannelConfig, restoreMaskedConfig } from "../../../alerting/application/utils/channel-config-secrets";
import { ICommandHandler, CommandHandler } from '@nestjs/cqrs';
import { Injectable, NotFoundException } from '@nestjs/common';
import { UpdateNotificationChannelCommand } from '../commands/UpdateNotificationChannel.command';
import { NotificationChannelResponseDto } from '../dto/NotificationChannelResponse.dto';
import { NotificationChannelRepository } from '../../infrastructure/repositories/NotificationChannelRepository';
import { NotificationChannelEntity } from '../../infrastructure/entities/NotificationChannel.entity';

@CommandHandler(UpdateNotificationChannelCommand)
@Injectable()
export class UpdateNotificationChannelHandler
  implements ICommandHandler<UpdateNotificationChannelCommand>
{
  constructor(
    private readonly channelRepository: NotificationChannelRepository,
  ) {}

  async execute(
    command: UpdateNotificationChannelCommand,
  ): Promise<NotificationChannelResponseDto> {
    const existing = await this.channelRepository.findById(command.id);

    if (!existing || existing.organizationId !== command.organizationId) {
      throw new NotFoundException(
        `Notification channel '${command.id}' not found`,
      );
    }

    const patch: Partial<NotificationChannelEntity> = {};

    if (command.name !== undefined) patch.name = command.name;
    if (command.config !== undefined) {
      patch.config = restoreMaskedConfig(command.config, existing.config);
    }
    if (command.enabled !== undefined) patch.enabled = command.enabled;

    await this.channelRepository.update(command.id, patch);

    const updated = await this.channelRepository.findById(command.id);

    return this.toDto(updated!);
  }

  private toDto(entity: NotificationChannelEntity): NotificationChannelResponseDto {
    return {
      id: entity.id,
      organizationId: entity.organizationId,
      name: entity.name,
      type: entity.type,
      config: maskChannelConfig(entity.config),
      enabled: entity.enabled,
      verified: entity.verified,
      lastTestedAt: entity.lastTestedAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
