import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { GetDetectionRuleQuery } from '../queries/GetDetectionRule.query';
import { DETECTION_RULE_REPOSITORY } from '../../domain/repositories/IDetectionRuleRepository';
import type { IDetectionRuleRepository } from '../../domain/repositories/IDetectionRuleRepository';

@QueryHandler(GetDetectionRuleQuery)
export class GetDetectionRuleHandler implements IQueryHandler<GetDetectionRuleQuery> {
  constructor(
    @Inject(DETECTION_RULE_REPOSITORY)
    private readonly ruleRepo: IDetectionRuleRepository,
  ) {}

  async execute(query: GetDetectionRuleQuery) {
    const rule = await this.ruleRepo.findById(query.id, query.organizationId);
    if (!rule) throw new NotFoundException(`Detection rule ${query.id} not found`);
    return rule;
  }
}
