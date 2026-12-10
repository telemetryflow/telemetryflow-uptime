export class GetAgentQuery {
  constructor(
    public readonly agentId: string,
    /** Caller's JWT organization — used to enforce tenant isolation. */
    public readonly organizationId?: string,
  ) {}
}
