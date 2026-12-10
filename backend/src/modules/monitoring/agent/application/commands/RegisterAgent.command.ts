export class RegisterAgentCommand {
  constructor(
    public readonly name: string,
    public readonly type: string,
    public readonly host: string,
    public readonly organizationId: string,
    public readonly port?: number,
    public readonly version?: string,
    public readonly labels?: Record<string, string>,
    public readonly config?: Record<string, unknown>,
    public readonly workspaceId?: string,
    public readonly tenantId?: string,
  ) {}
}
