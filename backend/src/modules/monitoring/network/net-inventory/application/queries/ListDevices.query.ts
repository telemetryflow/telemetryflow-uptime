import { ListDevicesFilters } from '../../domain/repositories/INetworkDeviceRepository';

export class ListDevicesQuery {
  constructor(public readonly filters: ListDevicesFilters) {}
}
