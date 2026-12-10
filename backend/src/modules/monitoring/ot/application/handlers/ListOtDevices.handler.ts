import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';

import { ListOtDevicesQuery } from '../queries/ListOtDevices.query';
import {
  OT_REPOSITORY,
  IOtRepository,
  OtDeviceItem,
} from '../../domain/repositories/IOtRepository';

@QueryHandler(ListOtDevicesQuery)
export class ListOtDevicesHandler implements IQueryHandler<ListOtDevicesQuery> {
  constructor(
    @Inject(OT_REPOSITORY)
    private readonly repo: IOtRepository,
  ) {}

  execute(query: ListOtDevicesQuery): Promise<{ items: OtDeviceItem[]; total: number }> {
    return this.repo.listDevices(query.params);
  }
}
