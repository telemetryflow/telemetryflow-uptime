import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { ListAnomalyEventsQuery } from '../queries/ListAnomalyEvents.query';
import { ANOMALY_EVENT_REPOSITORY } from '../../domain/repositories/IAnomalyEventRepository';
import type { IAnomalyEventRepository } from '../../domain/repositories/IAnomalyEventRepository';

@QueryHandler(ListAnomalyEventsQuery)
export class ListAnomalyEventsHandler implements IQueryHandler<ListAnomalyEventsQuery> {
  constructor(
    @Inject(ANOMALY_EVENT_REPOSITORY)
    private readonly eventRepo: IAnomalyEventRepository,
  ) {}

  async execute(query: ListAnomalyEventsQuery) {
    return this.eventRepo.findAll({
      organizationId: query.organizationId,
      detectionRuleId: query.detectionRuleId,
      severity: query.severity,
      signalType: query.signalType,
      from: query.from,
      to: query.to,
      page: query.page,
      pageSize: query.pageSize,
    });
  }
}
