import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

export class CreateDbPostgresqlMetricsTable1724001000010 extends BaseClickHouseMigration {
  name = 'CreateDbPostgresqlMetricsTable1724001000010';
  moduleName = 'monitoring-db-monitoring';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_postgresql_metrics table...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_postgresql_metrics (
          timestamp         DateTime64(3),
          instance_id       UUID,
          instance_host     String,
          dbname            LowCardinality(String),
          metric_name       LowCardinality(String),
          value             Float64,
          labels            Map(String, String),
          organization_id   String,
          workspace_id      String DEFAULT '',
          tenant_id         String DEFAULT ''
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (instance_id, metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: 'idx_pg_metrics_ts', column: 'timestamp', type: 'minmax' },
      { name: 'idx_pg_metrics_instance', column: 'instance_id', type: 'bloom_filter' },
      { name: 'idx_pg_metrics_metric', column: 'metric_name', type: 'set(128)' },
      { name: 'idx_pg_metrics_dbname', column: 'dbname', type: 'set(64)' },
      { name: 'idx_pg_metrics_org', column: 'organization_id', type: 'bloom_filter' },
    ];
    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_postgresql_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist or not supported
      }
    }
    this.log('db_postgresql_metrics table created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_postgresql_metrics` });
  }
}
