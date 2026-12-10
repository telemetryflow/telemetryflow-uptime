export class GetReplicationStatusQuery {
  constructor(public readonly instanceId: string, public readonly organizationId: string) {}
}
