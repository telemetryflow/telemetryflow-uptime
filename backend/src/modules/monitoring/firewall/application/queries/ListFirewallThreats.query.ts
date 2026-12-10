import { ListThreatsQuery } from '../../domain/repositories/IFirewallRepository';

export class ListFirewallThreatsQuery {
  constructor(public readonly params: ListThreatsQuery) {}
}
