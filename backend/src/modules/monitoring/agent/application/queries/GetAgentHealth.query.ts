export class GetAgentHealthQuery {
  constructor(
    public readonly agentId: string,
    public readonly limit: number = 100,
    public readonly from?: Date,
    public readonly to?: Date,
    /** Caller's JWT organization — used to enforce tenant isolation. */
    public readonly organizationId?: string,
  ) {}
}
