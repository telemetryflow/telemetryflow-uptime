import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';

import { ListDeviceRulesQuery } from '../queries/ListDeviceRules.query';
import { RuleAnalyticsService } from '../services/RuleAnalyticsService';
import {
  FIREWALL_REPOSITORY,
  IFirewallRepository,
  FirewallRuleItem,
} from '../../domain/repositories/IFirewallRepository';

@QueryHandler(ListDeviceRulesQuery)
export class ListDeviceRulesHandler
  implements IQueryHandler<ListDeviceRulesQuery>
{
  constructor(
    @Inject(FIREWALL_REPOSITORY)
    private readonly repo: IFirewallRepository,
    private readonly ruleAnalytics: RuleAnalyticsService,
  ) {}

  async execute(
    query: ListDeviceRulesQuery,
  ): Promise<{ items: FirewallRuleItem[] }> {
    // Recompute unused/shadowed/permissive/duplicate flags on read so the
    // console always reflects current hygiene state.
    await this.ruleAnalytics.analyzeDevice(query.organizationId, query.deviceId);
    return this.repo.listRulesForDevice(query.organizationId, query.deviceId);
  }
}
