export class DeadlockDetectedEvent {
  constructor(
    public readonly instanceId: string,
    public readonly count: number,
    public readonly organizationId: string,
  ) {}
}
