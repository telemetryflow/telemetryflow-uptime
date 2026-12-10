/**
 * DatabaseInstanceSeed — env-driven SELF-MONITORING PostgreSQL instance.
 *
 * Registers the platform's OWN PostgreSQL (from DATABASE_* env vars) as a
 * monitored instance so QAN + DB Inventory have a real target on first
 * setup. Deterministic ID so alert rules + QAN config can reference it.
 */

import { DataSource } from 'typeorm';
import { BaseSeed } from '@/database/shared/BaseSeed';
import { resolveSeedOrgId } from '@/database/shared/seed-tenancy';

// Deterministic ID — referenced by AlertRuleSeed and QAN config seeds
export const INSTANCE_IDS = {
  productionPrimary: 'c0000000-0000-0000-0000-000000000001',
  productionStandby1: 'c0000000-0000-0000-0000-000000000002',
  stagingDb: 'c0000000-0000-0000-0000-000000000003',
};

const QAN_COLLECTION_CONFIG = {
  collectionIntervalSeconds: 30,
  queryAnalyticsEnabled: true,
  schemaMonitoringEnabled: true,
  includeDatabases: [],
  excludeDatabases: [],
  typeSpecificToggles: {},
};

export class DatabaseInstanceSeed extends BaseSeed {
  name = 'DatabaseInstanceSeed';
  moduleName = 'monitoring-db-monitoring';
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const orgId = await resolveSeedOrgId(dataSource);

    const host = process.env.DATABASE_HOST || 'localhost';
    const port = Number(process.env.DATABASE_PORT || 5432);
    const database = process.env.DATABASE_NAME || 'telemetryflow_db';
    const user = process.env.DATABASE_USERNAME || 'postgres';
    const ssl = process.env.DATABASE_SSL === 'true';

    const instance = {
      id: INSTANCE_IDS.productionPrimary,
      name: 'postgresql-self',
      display_name: `PostgreSQL (${host}) — platform self-monitoring`,
      type: 'postgresql',
      host,
      port,
      database_name: database,
      version: '16.0',
      provider: 'self-hosted',
      environment: 'production',
      status: 'online',
      connection_config: {
        host,
        port,
        database,
        user,
        sslmode: ssl ? 'require' : 'disable',
      },
      collection_config: QAN_COLLECTION_CONFIG,
      tags: [
        { key: 'environment', value: 'production' },
        { key: 'qan', value: 'enabled' },
        { key: 'self-monitoring', value: 'true' },
      ],
    };

    // Reconcile any LEGACY row that already occupies this instance's natural key
    // (organization_id, host, port, database_name, type) under a DIFFERENT id —
    // e.g. seeded before self-monitoring adopted a deterministic id. Without this,
    // the fixed-id upsert below never matches the id conflict target and instead
    // violates uq_instance_host_port_db_type. Dropping the stale duplicate lets the
    // deterministic id own the row (required for agent instance-ID alignment).
    await dataSource.query(
      `DELETE FROM database_instances
        WHERE organization_id = $1 AND host = $2 AND port = $3
          AND database_name = $4 AND type = $5 AND id <> $6`,
      [
        orgId,
        instance.host,
        instance.port,
        instance.database_name,
        instance.type,
        instance.id,
      ],
    );

    // Insert into the shared database_instances table (db-inventory owns it).
    // ON CONFLICT targets the business unique key (org, host, port, db, type)
    // so a pre-existing row for the same PG server (e.g. from the inventory
    // demo seed with a different id) is UPDATED in place rather than
    // triggering uq_instance_host_port_db_type.
    const inserted = await dataSource.query(
      `INSERT INTO database_instances (
         id, name, display_name, type, host, port, database_name, version,
         provider, environment, status, connection_config, collection_config,
         tags, organization_id, last_seen_at
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14::jsonb,$15,now()
       )
       ON CONFLICT (organization_id, host, port, database_name, type) DO UPDATE SET
         name = EXCLUDED.name,
         display_name = EXCLUDED.display_name,
         connection_config = EXCLUDED.connection_config,
         collection_config = EXCLUDED.collection_config,
         tags = EXCLUDED.tags,
         status = EXCLUDED.status,
         last_seen_at = now()
       RETURNING id`,
      [
        instance.id, instance.name, instance.display_name, instance.type,
        instance.host, instance.port, instance.database_name, instance.version,
        instance.provider, instance.environment, instance.status,
        JSON.stringify(instance.connection_config),
        JSON.stringify(instance.collection_config),
        JSON.stringify(instance.tags),
        orgId,
      ],
    );

    this.log(
      inserted.length > 0
        ? `Seeded self-monitoring PostgreSQL instance (${host}:${port}/${database}) — QAN enabled`
        : `Self-monitoring PostgreSQL instance already present (${host}:${port})`,
    );
  }
}
