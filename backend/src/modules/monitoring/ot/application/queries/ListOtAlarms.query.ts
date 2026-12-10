import { ListAlarmsQuery } from '../../domain/repositories/IOtRepository';

export class ListOtAlarmsQuery {
  constructor(public readonly params: ListAlarmsQuery) {}
}
