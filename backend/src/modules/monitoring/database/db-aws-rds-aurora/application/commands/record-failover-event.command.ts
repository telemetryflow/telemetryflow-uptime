export class RecordFailoverEventCommand {
  constructor(
    public readonly organizationId: string,
    public readonly clusterIdentifier: string,
    public readonly previousWriter: string,
    public readonly newWriter: string,
    public readonly failoverType: string,
    public readonly timestamp: string,
  ) {}
}
