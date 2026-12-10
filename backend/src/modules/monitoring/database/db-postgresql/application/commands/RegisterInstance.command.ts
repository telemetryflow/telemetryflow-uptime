/**
 * RegisterInstance Command
 *
 * Initiates registration of a new PostgreSQL database instance.
 * The handler validates uniqueness, encrypts credentials, creates the
 * aggregate, persists it, and publishes the InstanceRegistered event.
 */

export class RegisterInstanceCommand {
  constructor(
    public readonly name: string,
    public readonly displayName: string | undefined,
    public readonly host: string,
    public readonly port: number,
    public readonly user: string,
    public readonly password: string,
    public readonly dbname: string | undefined,
    public readonly sslmode: string | undefined,
    public readonly sslConfig: {
      tlsCaCert?: string;
      tlsClientCert?: string;
      tlsClientKey?: string;
    } | undefined,
    public readonly collectionConfig:
      | {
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
        }
      | undefined,
    public readonly provider: string | undefined,
    public readonly region: string | undefined,
    public readonly tags: string[] | undefined,
    public readonly organizationId: string,
    public readonly workspaceId: string | undefined,
    public readonly tenantId: string | undefined,
  ) {}
}
