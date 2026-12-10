import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Injectable, NotFoundException } from "@nestjs/common";
import { GetNotificationTemplateQuery } from "../queries/GetNotificationTemplate.query";
import { NotificationTemplateResponseDto } from "../dto/NotificationTemplateResponse.dto";
import { NotificationTemplateRepository } from "../../infrastructure/repositories/NotificationTemplateRepository";
import { mapTemplateToDto } from "./mapTemplateToDto";

@QueryHandler(GetNotificationTemplateQuery)
@Injectable()
export class GetNotificationTemplateHandler
  implements IQueryHandler<GetNotificationTemplateQuery>
{
  constructor(
    private readonly templateRepository: NotificationTemplateRepository,
  ) {}

  async execute(
    query: GetNotificationTemplateQuery,
  ): Promise<NotificationTemplateResponseDto> {
    const entity = await this.templateRepository.findByIdOrKey(
      query.idOrKey,
      query.organizationId,
    );

    if (!entity) {
      throw new NotFoundException(
        `Notification template not found: ${query.idOrKey}`,
      );
    }

    return mapTemplateToDto(entity);
  }
}
