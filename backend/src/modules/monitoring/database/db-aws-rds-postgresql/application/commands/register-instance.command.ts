export class RegisterInstanceCommand {
  constructor(
    public readonly organizationId: string,
    public readonly credentialId: string,
    public readonly dbInstanceIdentifier: string,
    public readonly displayName?: string,
    public readonly agentConnectionId?: string,
    public readonly workspaceId?: string,
  ) {}
}
