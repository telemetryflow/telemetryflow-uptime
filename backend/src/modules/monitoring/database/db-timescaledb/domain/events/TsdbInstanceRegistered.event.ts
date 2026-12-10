export class TsdbInstanceRegisteredEvent {
  constructor(
    public readonly instanceId: string,
    public readonly name: string,
    public readonly organizationId: string,
  ) {}
}
