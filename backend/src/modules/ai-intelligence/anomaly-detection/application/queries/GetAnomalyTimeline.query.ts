export class GetAnomalyTimelineQuery {
  constructor(
    readonly organizationId: string,
    readonly from: Date,
    readonly to: Date,
    readonly interval = '1h',
  ) {}
}
