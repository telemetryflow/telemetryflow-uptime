import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

export class CreateDbPostgresqlQueriesTable1724001000011 extends BaseClickHouseMigration {
  name = 'CreateDbPostgresqlQueriesTable1724001000011';
  moduleName = 'monitoring-db-monitoring';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_postgresql_queries table...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_postgresql_queries (
          timestamp           DateTime64(3),
          instance_id         UUID,
          dbname              LowCardinality(String),
          queryid             Int64,
          fingerprint         String,
          query_text          String,
          usename             LowCardinality(String),
          calls               UInt64,
          total_exec_time_ms  Float64,
          min_exec_time_ms    Float64,
          max_exec_time_ms    Float64,
          mean_exec_time_ms   Float64,
          stddev_exec_time_ms Float64,
          rows                UInt64,
          shared_blks_hit     UInt64,
          shared_blks_read    UInt64,
          shared_blks_dirtied UInt64,
          shared_blks_written UInt64,
          local_blks_hit      UInt64,
          local_blks_read     UInt64,
          temp_blks_read      UInt64,
          temp_blks_written   UInt64,
          blk_read_time_ms    Float64,
          blk_write_time_ms   Float64,
          wal_records         UInt64,
          wal_fpi             UInt64,
          wal_bytes           UInt64,
          organization_id     String,
          workspace_id        String DEFAULT '',
          tenant_id           String DEFAULT ''
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (instance_id, queryid, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: 'idx_pg_queries_ts', column: 'timestamp', type: 'minmax' },
      { name: 'idx_pg_queries_instance', column: 'instance_id', type: 'bloom_filter' },
      { name: 'idx_pg_queries_dbname', column: 'dbname', type: 'set(64)' },
      { name: 'idx_pg_queries_usename', column: 'usename', type: 'set(32)' },
      { name: 'idx_pg_queries_org', column: 'organization_id', type: 'bloom_filter' },
    ];
    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_postgresql_queries ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist or not supported
      }
    }
    this.log('db_postgresql_queries table created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_postgresql_queries` });
  }
}
