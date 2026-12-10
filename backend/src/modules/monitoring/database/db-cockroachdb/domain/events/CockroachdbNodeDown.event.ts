export class CockroachdbNodeDownEvent {
  constructor(
    public readonly clusterId: string,
    public readonly nodeId: string,
    public readonly lastSeen: Date,
    public readonly organizationId: string,
  ) {}
}
