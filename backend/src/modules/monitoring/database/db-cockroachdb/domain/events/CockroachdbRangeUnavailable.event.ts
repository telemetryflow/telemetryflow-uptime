export class CockroachdbRangeUnavailableEvent {
  constructor(
    public readonly clusterId: string,
    public readonly rangeIds: string[],
    public readonly organizationId: string,
  ) {}
}
