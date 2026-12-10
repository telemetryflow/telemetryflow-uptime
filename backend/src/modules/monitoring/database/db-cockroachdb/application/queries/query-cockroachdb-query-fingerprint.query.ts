export class QueryCockroachdbQueryFingerprintQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly fingerprintId: string,
    public readonly from: Date,
    public readonly to: Date,
  ) {}
}
