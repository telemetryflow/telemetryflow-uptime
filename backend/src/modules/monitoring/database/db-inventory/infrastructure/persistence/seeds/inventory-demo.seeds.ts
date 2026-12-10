import { v4 as uuidv4 } from 'uuid';
import { BaseSeed } from '@/database/shared/BaseSeed';

const QAN_COLLECTION_CONFIG = {
  collectionIntervalSeconds: 30,
  queryAnalyticsEnabled: true,
  schemaMonitoringEnabled: true,
  includeDatabases: [],
  excludeDatabases: [],
  typeSpecificToggles: {},
};

const INSTANCES = [
  {
    id: uuidv4(),
    name: 'postgresql-localhost',
    display_name: 'PostgreSQL (localhost)',
    type: 'postgresql',
    host: 'localhost',
    port: 5432,
    database_name: 'telemetryflow_db',
    version: '16.0',
    provider: 'self-hosted',
    environment: 'production',
    status: 'online',
    connection_config: {
      host: 'localhost',
      port: 5432,
      database: 'telemetryflow_db',
      user: 'postgres',
      sslmode: 'disable',
    },
    collection_config: QAN_COLLECTION_CONFIG,
    tags: [
      { key: 'environment', value: 'production' },
      { key: 'qan', value: 'enabled' },
    ],
  },
  {
    id: uuidv4(),
    name: 'clickhouse-localhost',
    display_name: 'ClickHouse (localhost)',
    type: 'clickhouse',
    host: 'localhost',
    port: 8123,
    database_name: 'telemetryflow_db',
    version: '24.12',
    provider: 'self-hosted',
    environment: 'production',
    status: 'online',
    connection_config: {
      host: 'localhost',
      port: 8123,
      database: 'telemetryflow_db',
      user: 'tfo_admin',
      protocol: 'http',
    },
    collection_config: QAN_COLLECTION_CONFIG,
    tags: [
      { key: 'environment', value: 'production' },
      { key: 'qan', value: 'enabled' },
    ],
  },
];

export class InventoryDemoSeeds extends BaseSeed {
  name = 'QanInventorySeed';
  moduleName = 'monitoring-db-inventory';
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: import('typeorm').DataSource): Promise<void> {
    const orgRow: { organization_id: string }[] = await dataSource.query(
      `SELECT organization_id FROM organizations WHERE deleted_at IS NULL AND is_active = true ORDER BY created_at LIMIT 1`,
    );
    const orgId = orgRow[0]?.organization_id;
    if (!orgId) {
      throw new Error('No active organization found — cannot seed inventory');
    }

    for (const inst of INSTANCES) {
      const { tags, ...fields } = inst;

      const result = await dataSource.query(
        `INSERT INTO database_instances (
          id, name, display_name, type, host, port, database_name, version, provider,
          region, environment, status, connection_config, collection_config, metadata,
          last_seen_at, error_count, organization_id
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18
        )
        ON CONFLICT ON CONSTRAINT uq_instance_name_type
        DO UPDATE SET
          collection_config = EXCLUDED.collection_config,
          connection_config = EXCLUDED.connection_config,
          status = EXCLUDED.status
        RETURNING id`,
        [
          fields.id,
          fields.name,
          fields.display_name ?? null,
          fields.type,
          fields.host,
          fields.port,
          (fields as any).database_name ?? null,
          fields.version ?? null,
          fields.provider,
          null,
          fields.environment,
          fields.status,
          JSON.stringify(fields.connection_config ?? {}),
          JSON.stringify(fields.collection_config ?? {}),
          '{}',
          new Date(),
          0,
          orgId,
        ],
      );

      // Use the actual instance ID (may differ from generated UUID if upserted)
      const instanceId = result[0]?.id ?? fields.id;
      this.logSuccess(`Seeded instance: ${fields.name} (${fields.type}) → ${instanceId}`);

      for (const tag of tags) {
        await dataSource.query(
          `INSERT INTO database_instance_tags (id, instance_id, key, value)
           VALUES ($1,$2,$3,$4)
           ON CONFLICT DO NOTHING`,
          [uuidv4(), instanceId, tag.key, tag.value],
        );
      }
    }
  }
}

export const InventoryDemoSeedsConstructor = InventoryDemoSeeds;
export const DbInventorySeeds = [InventoryDemoSeeds];
