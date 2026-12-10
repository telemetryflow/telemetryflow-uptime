import { ListDevicesQuery } from '../../domain/repositories/IFirewallRepository';

export class ListFirewallDevicesQuery {
  constructor(public readonly params: ListDevicesQuery) {}
}
