export class GetSlowQueryLogQuery {
  constructor(
    public readonly instanceId: string,
    public readonly from: string,
    public readonly to: string,
    public readonly threshold: number | undefined,
    public readonly organizationId: string,
  ) {}
}
