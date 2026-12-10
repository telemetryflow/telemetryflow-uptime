export class CockroachdbChangefeedFailedEvent {
  constructor(
    public readonly clusterId: string,
    public readonly jobId: string,
    public readonly error: string,
    public readonly organizationId: string,
  ) {}
}
