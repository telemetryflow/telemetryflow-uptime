export class GetOverviewQuery {
  constructor(
    public readonly organizationId: string,
    public readonly timeStart?: Date,
    public readonly timeEnd?: Date,
  ) {}
}
