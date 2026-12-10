import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';

import { ListFirewallThreatsQuery } from '../queries/ListFirewallThreats.query';
import {
  FIREWALL_REPOSITORY,
  IFirewallRepository,
  ThreatEventItem,
} from '../../domain/repositories/IFirewallRepository';

@QueryHandler(ListFirewallThreatsQuery)
export class ListFirewallThreatsHandler
  implements IQueryHandler<ListFirewallThreatsQuery>
{
  constructor(
    @Inject(FIREWALL_REPOSITORY)
    private readonly repo: IFirewallRepository,
  ) {}

  execute(
    query: ListFirewallThreatsQuery,
  ): Promise<{ items: ThreatEventItem[]; total: number }> {
    return this.repo.listThreats(query.params);
  }
}
