import { ListDevicesQuery } from '../../domain/repositories/IOtRepository';

export class ListOtDevicesQuery {
  constructor(public readonly params: ListDevicesQuery) {}
}
