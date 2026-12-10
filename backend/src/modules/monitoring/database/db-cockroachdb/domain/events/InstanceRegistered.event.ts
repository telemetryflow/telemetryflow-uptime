export class CockroachdbInstanceRegisteredEvent {
  constructor(
    public readonly instanceId: string,
    public readonly name: string,
    public readonly organizationId: string,
  ) {}
}
