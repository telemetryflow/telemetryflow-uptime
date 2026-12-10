export class UpdateInstanceCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly displayName?: string,
    public readonly collectionEnabled?: boolean,
    public readonly agentConnectionId?: string,
  ) {}
}
