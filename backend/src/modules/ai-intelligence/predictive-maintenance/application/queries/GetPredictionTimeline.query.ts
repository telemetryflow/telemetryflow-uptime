export class GetPredictionTimelineQuery {
  constructor(
    public readonly organizationId: string,
    public readonly resourceType?: string,
    public readonly from?: Date,
    public readonly to?: Date,
    public readonly step?: string,
  ) {}
}
