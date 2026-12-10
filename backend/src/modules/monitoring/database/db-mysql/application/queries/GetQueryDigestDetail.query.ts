export class GetQueryDigestDetailQuery {
  constructor(
    public readonly instanceId: string,
    public readonly digest: string,
    public readonly from: string,
    public readonly to: string,
    public readonly organizationId: string,
  ) {}
}
