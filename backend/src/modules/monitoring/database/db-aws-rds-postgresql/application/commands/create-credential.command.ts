export class CreateCredentialCommand {
  constructor(
    public readonly organizationId: string,
    public readonly name: string,
    public readonly credentialType: 'access_key' | 'role_assumption',
    public readonly accessKeyId?: string,
    public readonly secretAccessKey?: string,
    public readonly roleArn?: string,
    public readonly externalId?: string,
    public readonly region: string = 'us-east-1',
    public readonly workspaceId?: string,
  ) {}
}
