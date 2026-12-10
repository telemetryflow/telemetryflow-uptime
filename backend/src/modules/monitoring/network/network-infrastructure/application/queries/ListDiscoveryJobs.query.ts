import { ListDiscoveryJobsFilters } from '../../domain/repositories/INetworkInfrastructureRepository';

export class ListDiscoveryJobsQuery {
  constructor(public readonly filters: ListDiscoveryJobsFilters) {}
}
