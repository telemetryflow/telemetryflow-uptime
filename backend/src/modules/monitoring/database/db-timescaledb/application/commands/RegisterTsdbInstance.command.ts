export class RegisterTsdbInstanceCommand {
  constructor(
    public readonly organizationId: string,
    public readonly name: string,
    public readonly host: string,
    public readonly port: number,
    public readonly databaseName: string,
    public readonly pgVersion?: string,
    public readonly tsdbVersion?: string,
    public readonly isDistributed?: boolean,
    public readonly tags?: Record<string, string>,
    public readonly workspaceId?: string,
    public readonly tenantId?: string,
  ) {}
}
