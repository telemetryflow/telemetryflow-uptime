import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { ListDetectionRulesQuery } from '../queries/ListDetectionRules.query';
import { DETECTION_RULE_REPOSITORY } from '../../domain/repositories/IDetectionRuleRepository';
import type { IDetectionRuleRepository } from '../../domain/repositories/IDetectionRuleRepository';

@QueryHandler(ListDetectionRulesQuery)
export class ListDetectionRulesHandler implements IQueryHandler<ListDetectionRulesQuery> {
  constructor(
    @Inject(DETECTION_RULE_REPOSITORY)
    private readonly ruleRepo: IDetectionRuleRepository,
  ) {}

  async execute(query: ListDetectionRulesQuery) {
    return this.ruleRepo.findAll(
      query.organizationId,
      query.page,
      query.pageSize,
      query.search,
      query.state,
    );
  }
}
