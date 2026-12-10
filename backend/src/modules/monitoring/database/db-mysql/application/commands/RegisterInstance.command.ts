export class RegisterInstanceCommand {
  constructor(
    public readonly name: string,
    public readonly displayName: string | undefined,
    public readonly type: string,
    public readonly host: string,
    public readonly port: number,
    public readonly username: string,
    public readonly password: string,
    public readonly tlsEnabled: boolean,
    public readonly databaseName: string | undefined,
    public readonly tags: Record<string, string>,
    public readonly collectionIntervalSeconds: number,
    public readonly queryAnalyticsEnabled: boolean,
    public readonly schemaMonitoringEnabled: boolean,
    public readonly includeDatabases: string[],
    public readonly excludeDatabases: string[],
    public readonly organizationId: string,
    public readonly workspaceId: string | undefined,
    public readonly tenantId: string | undefined,
  ) {}
}
