export class CredentialValidatedEvent {
  constructor(
    public readonly credentialId: string,
    public readonly organizationId: string,
    public readonly isValid: boolean,
    public readonly accountId?: string,
    public readonly occurredAt: Date = new Date(),
  ) {}
}
