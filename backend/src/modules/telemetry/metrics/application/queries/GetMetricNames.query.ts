export class GetMetricNamesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly prefix?: string,
  ) {}
}
