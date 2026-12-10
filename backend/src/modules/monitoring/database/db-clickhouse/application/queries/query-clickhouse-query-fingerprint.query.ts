export class QueryClickHouseQueryFingerprintQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly fingerprint: string,
    public readonly from: Date,
    public readonly to: Date,
    public readonly limit: number = 100,
  ) {}
}
