export class GetDAXClustersQuery {
  constructor(
    public readonly organizationId: string,
    public readonly instanceId?: string,
  ) {}
}
