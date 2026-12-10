export class CredentialValidatedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly credentialId: string,
    public readonly organizationId: string,
    public readonly awsAccountId: string,
    public readonly awsUserArn: string,
  ) {
    this.occurredAt = new Date();
  }
}
