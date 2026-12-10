export class ListAuditLogsQuery {
  constructor(
    public readonly orgId: string,
    public readonly userId?: string,
    public readonly action?: string,
    public readonly resource?: string,
    public readonly from?: Date,
    public readonly to?: Date,
    public readonly page: number = 1,
    public readonly limit: number = 20,
  ) {}
}
