import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetAnomalyStatsQuery } from '../queries/GetAnomalyStats.query';
import { ANOMALY_EVENT_REPOSITORY } from '../../domain/repositories/IAnomalyEventRepository';
import type { IAnomalyEventRepository } from '../../domain/repositories/IAnomalyEventRepository';
import { DETECTION_RULE_REPOSITORY } from '../../domain/repositories/IDetectionRuleRepository';
import type { IDetectionRuleRepository } from '../../domain/repositories/IDetectionRuleRepository';

@QueryHandler(GetAnomalyStatsQuery)
export class GetAnomalyStatsHandler implements IQueryHandler<GetAnomalyStatsQuery> {
  constructor(
    @Inject(ANOMALY_EVENT_REPOSITORY)
    private readonly eventRepo: IAnomalyEventRepository,
    @Inject(DETECTION_RULE_REPOSITORY)
    private readonly ruleRepo: IDetectionRuleRepository,
  ) {}

  async execute(query: GetAnomalyStatsQuery) {
    const [stats, activeRules] = await Promise.all([
      this.eventRepo.getStats(query.organizationId),
      this.ruleRepo.findEnabled(query.organizationId),
    ]);

    return { ...stats, activeRules: activeRules.length };
  }
}
