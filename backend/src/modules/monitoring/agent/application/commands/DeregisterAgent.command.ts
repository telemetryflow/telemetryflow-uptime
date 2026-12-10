export class DeregisterAgentCommand {
  constructor(
    public readonly agentId: string,
    public readonly reason?: string,
    /** Caller's JWT organization — used to enforce tenant isolation. */
    public readonly organizationId?: string,
  ) {}
}
