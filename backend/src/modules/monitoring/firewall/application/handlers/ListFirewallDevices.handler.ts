import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';

import { ListFirewallDevicesQuery } from '../queries/ListFirewallDevices.query';
import {
  FIREWALL_REPOSITORY,
  IFirewallRepository,
  FirewallDeviceItem,
} from '../../domain/repositories/IFirewallRepository';

@QueryHandler(ListFirewallDevicesQuery)
export class ListFirewallDevicesHandler
  implements IQueryHandler<ListFirewallDevicesQuery>
{
  constructor(
    @Inject(FIREWALL_REPOSITORY)
    private readonly repo: IFirewallRepository,
  ) {}

  execute(
    query: ListFirewallDevicesQuery,
  ): Promise<{ items: FirewallDeviceItem[]; total: number }> {
    return this.repo.listDevices(query.params);
  }
}
