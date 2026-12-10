export class GetCredentialByIdQuery {
  constructor(
    public readonly credentialId: string,
    public readonly organizationId: string,
  ) {}
}
