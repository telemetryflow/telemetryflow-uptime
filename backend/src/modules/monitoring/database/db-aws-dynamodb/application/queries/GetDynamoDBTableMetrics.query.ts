export class GetDynamoDBTableMetricsQuery {
  constructor(
    public readonly tableId: string,
    public readonly organizationId: string,
    public readonly metricNames: string[],
    public readonly startTime: Date,
    public readonly endTime: Date,
    public readonly stepSeconds?: number,
    public readonly rollup?: 'raw' | '1m' | '1h' | '1d',
  ) {}
}
