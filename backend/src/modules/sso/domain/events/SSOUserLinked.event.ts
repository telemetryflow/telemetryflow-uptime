export class SSOUserLinkedEvent {
  constructor(
    public readonly identityId: string,
    public readonly userId: string,
    public readonly provider: string,
    public readonly externalId: string,
    public readonly occurredAt: Date = new Date(),
  ) {}
}
