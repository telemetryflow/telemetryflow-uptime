export class ValidateCredentialCommand {
  constructor(
    public readonly credentialId: string,
    public readonly organizationId: string,
  ) {}
}
