import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';

import { GetFirewallOverviewQuery } from '../queries/GetFirewallOverview.query';
import {
  FIREWALL_REPOSITORY,
  IFirewallRepository,
  FirewallOverview,
} from '../../domain/repositories/IFirewallRepository';

@QueryHandler(GetFirewallOverviewQuery)
export class GetFirewallOverviewHandler
  implements IQueryHandler<GetFirewallOverviewQuery>
{
  constructor(
    @Inject(FIREWALL_REPOSITORY)
    private readonly repo: IFirewallRepository,
  ) {}

  execute(query: GetFirewallOverviewQuery): Promise<FirewallOverview> {
    return this.repo.getOverview(query.organizationId);
  }
}
