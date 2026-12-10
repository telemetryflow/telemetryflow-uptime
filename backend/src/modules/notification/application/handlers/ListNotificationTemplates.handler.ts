import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { ListNotificationTemplatesQuery } from "../queries/ListNotificationTemplates.query";
import { NotificationTemplateResponseDto } from "../dto/NotificationTemplateResponse.dto";
import { NotificationTemplateRepository } from "../../infrastructure/repositories/NotificationTemplateRepository";
import { NotificationTemplateEntity } from "../../infrastructure/entities/NotificationTemplate.entity";
import { mapTemplateToDto } from "./mapTemplateToDto";

@QueryHandler(ListNotificationTemplatesQuery)
@Injectable()
export class ListNotificationTemplatesHandler
  implements IQueryHandler<ListNotificationTemplatesQuery>
{
  constructor(
    private readonly templateRepository: NotificationTemplateRepository,
  ) {}

  async execute(
    query: ListNotificationTemplatesQuery,
  ): Promise<NotificationTemplateResponseDto[]> {
    const entities: NotificationTemplateEntity[] =
      await this.templateRepository.findCatalog(query.organizationId, {
        category: query.category,
        channel: query.channel,
        enabled: query.enabled,
      });

    return entities.map((e) => mapTemplateToDto(e));
  }
}
