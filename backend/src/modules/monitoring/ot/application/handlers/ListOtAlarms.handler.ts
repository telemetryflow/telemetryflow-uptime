import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';

import { ListOtAlarmsQuery } from '../queries/ListOtAlarms.query';
import {
  OT_REPOSITORY,
  IOtRepository,
  OtAlarmItem,
} from '../../domain/repositories/IOtRepository';

@QueryHandler(ListOtAlarmsQuery)
export class ListOtAlarmsHandler implements IQueryHandler<ListOtAlarmsQuery> {
  constructor(
    @Inject(OT_REPOSITORY)
    private readonly repo: IOtRepository,
  ) {}

  execute(query: ListOtAlarmsQuery): Promise<{ items: OtAlarmItem[]; total: number }> {
    return this.repo.listAlarms(query.params);
  }
}
