export class AgentSyncInstanceCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly version?: string,
    public readonly metadata?: Record<string, unknown>,
    public readonly status?: string,
    public readonly errorMessage?: string,
  ) {}
}
