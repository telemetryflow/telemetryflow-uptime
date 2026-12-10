export class RecordHeartbeatCommand {
  constructor(
    public readonly agentId: string,
    public readonly status?: string,
    public readonly metrics?: Record<string, unknown>,
    public readonly responseTimeMs?: number,
    public readonly organizationId?: string,
    public readonly workspaceId?: string,
    public readonly labels?: Record<string, string>,
  ) {}
}
