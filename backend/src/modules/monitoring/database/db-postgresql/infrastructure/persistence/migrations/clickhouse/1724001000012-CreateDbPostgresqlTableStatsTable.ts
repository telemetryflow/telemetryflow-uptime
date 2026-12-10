import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

export class CreateDbPostgresqlTableStatsTable1724001000012 extends BaseClickHouseMigration {
  name = 'CreateDbPostgresqlTableStatsTable1724001000012';
  moduleName = 'monitoring-db-monitoring';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_postgresql_table_stats table...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_postgresql_table_stats (
          timestamp         DateTime64(3),
          instance_id       UUID,
          dbname            LowCardinality(String),
          schemaname        LowCardinality(String),
          tablename         String,
          seq_scan          UInt64,
          seq_tup_read      UInt64,
          idx_scan          UInt64,
          idx_tup_fetch     UInt64,
          n_tup_ins         UInt64,
          n_tup_upd         UInt64,
          n_tup_del         UInt64,
          n_tup_hot_upd     UInt64,
          n_live_tup        UInt64,
          n_dead_tup        UInt64,
          table_size_bytes  UInt64,
          total_size_bytes  UInt64,
          bloat_pct         Float32,
          bloat_bytes       UInt64,
          last_vacuum       Nullable(DateTime64(3)),
          last_autovacuum   Nullable(DateTime64(3)),
          last_analyze      Nullable(DateTime64(3)),
          last_autoanalyze  Nullable(DateTime64(3)),
          organization_id   String,
          workspace_id      String DEFAULT '',
          tenant_id         String DEFAULT ''
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (instance_id, dbname, schemaname, tablename, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: 'idx_pg_tblstats_ts', column: 'timestamp', type: 'minmax' },
      { name: 'idx_pg_tblstats_instance', column: 'instance_id', type: 'bloom_filter' },
      { name: 'idx_pg_tblstats_dbname', column: 'dbname', type: 'set(64)' },
      { name: 'idx_pg_tblstats_schema', column: 'schemaname', type: 'set(64)' },
      { name: 'idx_pg_tblstats_org', column: 'organization_id', type: 'bloom_filter' },
    ];
    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_postgresql_table_stats ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist or not supported
      }
    }
    this.log('db_postgresql_table_stats table created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_postgresql_table_stats` });
  }
}
