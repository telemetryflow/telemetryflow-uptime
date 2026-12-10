import { maskChannelConfig } from "../../../alerting/application/utils/channel-config-secrets";
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Injectable, NotFoundException } from '@nestjs/common';
import { GetNotificationChannelQuery } from '../queries/GetNotificationChannel.query';
import { NotificationChannelResponseDto } from '../dto/NotificationChannelResponse.dto';
import { NotificationChannelRepository } from '../../infrastructure/repositories/NotificationChannelRepository';
import { NotificationChannelEntity } from '../../infrastructure/entities/NotificationChannel.entity';

@QueryHandler(GetNotificationChannelQuery)
@Injectable()
export class GetNotificationChannelHandler
  implements IQueryHandler<GetNotificationChannelQuery>
{
  constructor(
    private readonly channelRepository: NotificationChannelRepository,
  ) {}

  async execute(
    query: GetNotificationChannelQuery,
  ): Promise<NotificationChannelResponseDto> {
    const entity = await this.channelRepository.findById(query.id);

    if (!entity || entity.organizationId !== query.organizationId) {
      throw new NotFoundException(
        `Notification channel '${query.id}' not found`,
      );
    }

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
