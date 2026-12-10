export class UpdateInstanceCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly name?: string,
    public readonly displayName?: string,
    public readonly host?: string,
    public readonly port?: number,
    public readonly databaseName?: string,
    public readonly provider?: string,
    public readonly environment?: string,
    public readonly region?: string,
    public readonly connectionConfig?: Record<string, unknown>,
    public readonly collectionConfig?: Record<string, unknown>,
  ) {}
}
