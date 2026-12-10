export class DeleteCredentialCommand {
  constructor(
    public readonly credentialId: string,
    public readonly organizationId: string,
  ) {}
}
