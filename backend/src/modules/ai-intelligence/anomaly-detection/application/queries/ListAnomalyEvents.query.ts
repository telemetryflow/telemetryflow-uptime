export class ListAnomalyEventsQuery {
  constructor(
    readonly organizationId: string,
    readonly page = 1,
    readonly pageSize = 20,
    readonly detectionRuleId?: string,
    readonly severity?: string,
    readonly signalType?: string,
    readonly from?: Date,
    readonly to?: Date,
  ) {}
}
