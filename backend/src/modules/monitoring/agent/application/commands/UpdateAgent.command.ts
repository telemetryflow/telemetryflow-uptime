export class UpdateAgentCommand {
  constructor(
    public readonly agentId: string,
    public readonly name?: string,
    public readonly host?: string,
    public readonly port?: number,
    public readonly version?: string,
    public readonly labels?: Record<string, string>,
    public readonly config?: Record<string, unknown>,
    /** Caller's JWT organization — used to enforce tenant isolation. */
    public readonly organizationId?: string,
  ) {}
}
