export class UpdateInstanceCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly name?: string,
    public readonly displayName?: string,
    public readonly host?: string,
    public readonly port?: number,
    public readonly username?: string,
    public readonly password?: string,
    public readonly tlsEnabled?: boolean,
    public readonly databaseName?: string,
    public readonly tags?: Record<string, string>,
    public readonly collectionIntervalSeconds?: number,
    public readonly queryAnalyticsEnabled?: boolean,
    public readonly schemaMonitoringEnabled?: boolean,
    public readonly includeDatabases?: string[],
    public readonly excludeDatabases?: string[],
  ) {}
}
