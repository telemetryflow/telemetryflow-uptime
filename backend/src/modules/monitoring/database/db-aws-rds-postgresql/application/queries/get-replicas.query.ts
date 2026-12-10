export class GetReplicasQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}
