import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * Create Materialized View for PostgreSQL query stats rollup:
 *   raw -> 1h target (SummingMergeTree, aggregated per queryid)
 */
export class CreateDbPostgresqlQueriesMV1724001000014 extends BaseClickHouseMigration {
  name = 'CreateDbPostgresqlQueriesMV1724001000014';
  moduleName = 'monitoring-db-monitoring';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    // -------------------------------------------------------------------------
    // 1-hour query stats rollup target table
    // -------------------------------------------------------------------------
    this.log('Creating db_postgresql_queries_1h_target table...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_postgresql_queries_1h_target (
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
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (instance_id, queryid, dbname, organization_id, workspace_id, tenant_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 365 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // -------------------------------------------------------------------------
    // 1-hour query stats materialized view
    // -------------------------------------------------------------------------
    this.log('Creating db_postgresql_queries_1h materialized view...');
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.db_postgresql_queries_1h
        TO ${database}.db_postgresql_queries_1h_target
        AS SELECT
          toStartOfHour(timestamp) AS timestamp,
          instance_id,
          dbname,
          queryid,
          any(fingerprint) AS fingerprint,
          any(query_text) AS query_text,
          any(usename) AS usename,
          sum(calls) AS calls,
          sum(total_exec_time_ms) AS total_exec_time_ms,
          min(min_exec_time_ms) AS min_exec_time_ms,
          max(max_exec_time_ms) AS max_exec_time_ms,
          avg(mean_exec_time_ms) AS mean_exec_time_ms,
          avg(stddev_exec_time_ms) AS stddev_exec_time_ms,
          sum(rows) AS rows,
          sum(shared_blks_hit) AS shared_blks_hit,
          sum(shared_blks_read) AS shared_blks_read,
          sum(shared_blks_dirtied) AS shared_blks_dirtied,
          sum(shared_blks_written) AS shared_blks_written,
          sum(local_blks_hit) AS local_blks_hit,
          sum(local_blks_read) AS local_blks_read,
          sum(temp_blks_read) AS temp_blks_read,
          sum(temp_blks_written) AS temp_blks_written,
          sum(blk_read_time_ms) AS blk_read_time_ms,
          sum(blk_write_time_ms) AS blk_write_time_ms,
          sum(wal_records) AS wal_records,
          sum(wal_fpi) AS wal_fpi,
          sum(wal_bytes) AS wal_bytes,
          organization_id,
          workspace_id,
          tenant_id
        FROM ${database}.db_postgresql_queries
        GROUP BY timestamp, instance_id, dbname, queryid, organization_id, workspace_id, tenant_id
      `,
    });

    this.log('PostgreSQL queries MV created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.db_postgresql_queries_1h` });
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_postgresql_queries_1h_target` });
  }
}
