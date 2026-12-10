import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetAnomalyTimelineQuery } from '../queries/GetAnomalyTimeline.query';
import { ANOMALY_EVENT_REPOSITORY } from '../../domain/repositories/IAnomalyEventRepository';
import type { IAnomalyEventRepository } from '../../domain/repositories/IAnomalyEventRepository';

@QueryHandler(GetAnomalyTimelineQuery)
export class GetAnomalyTimelineHandler implements IQueryHandler<GetAnomalyTimelineQuery> {
  constructor(
    @Inject(ANOMALY_EVENT_REPOSITORY)
    private readonly eventRepo: IAnomalyEventRepository,
  ) {}

  async execute(query: GetAnomalyTimelineQuery) {
    return this.eventRepo.getTimeline(query.organizationId, query.from, query.to, query.interval);
  }
}
