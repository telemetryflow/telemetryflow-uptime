/**
 * UpdateInstance Command
 *
 * Updates configuration of an existing PostgreSQL database instance.
 * All fields are optional; only provided fields will be changed.
 * If a new password is supplied the handler will re-encrypt it.
 */

export class UpdateInstanceCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly name?: string,
    public readonly displayName?: string,
    public readonly host?: string,
    public readonly port?: number,
    public readonly user?: string,
    public readonly password?: string,
    public readonly dbname?: string,
    public readonly sslmode?: string,
    public readonly sslConfig?: {
      tlsCaCert?: string;
      tlsClientCert?: string;
      tlsClientKey?: string;
    },
    public readonly collectionConfig?: {
      metricsIntervalSeconds?: number;
      queryStatsIntervalSeconds?: number;
      tableStatsIntervalSeconds?: number;
      collectQueryText?: boolean;
      maxQueryTextLength?: number;
      collectExplainPlans?: boolean;
      slowQueryThresholdMs?: number;
      includeDatabases?: string[];
      excludeDatabases?: string[];
      excludeSchemas?: string[];
      collectSystemTables?: boolean;
    },
    public readonly provider?: string,
    public readonly region?: string,
    public readonly tags?: string[],
    public readonly workspaceId?: string,
    public readonly tenantId?: string,
  ) {}
}
