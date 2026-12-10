import { maskChannelConfig } from "../../../alerting/application/utils/channel-config-secrets";
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Injectable } from '@nestjs/common';
import { ListNotificationChannelsQuery } from '../queries/ListNotificationChannels.query';
import { NotificationChannelResponseDto } from '../dto/NotificationChannelResponse.dto';
import { NotificationChannelRepository } from '../../infrastructure/repositories/NotificationChannelRepository';
import { NotificationChannelEntity } from '../../infrastructure/entities/NotificationChannel.entity';

@QueryHandler(ListNotificationChannelsQuery)
@Injectable()
export class ListNotificationChannelsHandler
  implements IQueryHandler<ListNotificationChannelsQuery>
{
  constructor(
    private readonly channelRepository: NotificationChannelRepository,
  ) {}

  async execute(
    query: ListNotificationChannelsQuery,
  ): Promise<NotificationChannelResponseDto[]> {
    let entities: NotificationChannelEntity[];

    if (query.type) {
      entities = await this.channelRepository.findByType(
        query.organizationId,
        query.type,
      );

      if (query.enabled !== undefined) {
        entities = entities.filter((e) => e.enabled === query.enabled);
      }
    } else {
      entities = await this.channelRepository.findByOrganizationId(
        query.organizationId,
        { enabled: query.enabled },
      );
    }

    return entities.map((e) => this.toDto(e));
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
