import { ListInfraDevicesFilters } from '../../domain/repositories/INetworkInfrastructureRepository';

export class ListInfraDevicesQuery {
  constructor(public readonly filters: ListInfraDevicesFilters) {}
}
