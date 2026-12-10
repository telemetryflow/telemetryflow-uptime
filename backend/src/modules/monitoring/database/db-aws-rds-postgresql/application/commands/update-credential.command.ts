export class UpdateCredentialCommand {
  constructor(
    public readonly credentialId: string,
    public readonly organizationId: string,
    public readonly name?: string,
    public readonly accessKeyId?: string,
    public readonly secretAccessKey?: string,
    public readonly roleArn?: string,
    public readonly externalId?: string,
    public readonly region?: string,
  ) {}
}
