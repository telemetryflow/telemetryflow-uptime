export class AgentRegisterInstanceCommand {
  constructor(
    public readonly type: string,
    public readonly host: string,
    public readonly port: number,
    public readonly organizationId: string,
    public readonly agentId: string,
    public readonly databaseName?: string,
    public readonly version?: string,
    public readonly provider?: string,
    public readonly metadata?: Record<string, unknown>,
    public readonly tags?: Array<{ key: string; value: string }>,
  ) {}
}
