export class RegisterInstanceCommand {
  constructor(
    public readonly type: string,
    public readonly name: string,
    public readonly host: string,
    public readonly port: number,
    public readonly organizationId: string,
    public readonly databaseName?: string,
    public readonly provider?: string,
    public readonly environment?: string,
    public readonly region?: string,
    public readonly displayName?: string,
    public readonly connectionConfig?: Record<string, unknown>,
    public readonly collectionConfig?: Record<string, unknown>,
    public readonly tags?: Array<{ key: string; value: string }>,
    public readonly workspaceId?: string,
    public readonly tenantId?: string,
  ) {}
}
