import { maskChannelConfig } from "../../../alerting/application/utils/channel-config-secrets";
import { ICommandHandler, CommandHandler } from '@nestjs/cqrs';
import { Injectable, ConflictException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { CreateNotificationChannelCommand } from '../commands/CreateNotificationChannel.command';
import { NotificationChannelResponseDto } from '../dto/NotificationChannelResponse.dto';
import { NotificationChannelRepository } from '../../infrastructure/repositories/NotificationChannelRepository';
import { NotificationChannelEntity } from '../../infrastructure/entities/NotificationChannel.entity';

@CommandHandler(CreateNotificationChannelCommand)
@Injectable()
export class CreateNotificationChannelHandler
  implements ICommandHandler<CreateNotificationChannelCommand>
{
  constructor(
    private readonly channelRepository: NotificationChannelRepository,
  ) {}

  async execute(
    command: CreateNotificationChannelCommand,
  ): Promise<NotificationChannelResponseDto> {
    const existing = await this.channelRepository.findByType(
      command.organizationId,
      command.type,
    );

    const nameConflict = existing.find((ch) => ch.name === command.name);
    if (nameConflict) {
      throw new ConflictException(
        `Notification channel '${command.name}' already exists in this organization`,
      );
    }

    const entity = await this.channelRepository.create({
      id: uuidv4(),
      organizationId: command.organizationId,
      name: command.name,
      type: command.type,
      config: command.config,
      enabled: command.enabled,
      verified: false,
      lastTestedAt: null,
    });

    return this.toDto(entity);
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
