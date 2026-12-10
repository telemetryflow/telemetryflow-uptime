import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';
import { rawRetentionTtlExpression } from '@/database/shared/clickhouseTelemetryRetention';

/**
 * Creates the qan_metrics table for Query Analytics data.
 *
 * QAN data is pushed by TFO-Agent collectors (PostgreSQL pg_stat_statements,
 * MySQL performance_schema, MongoDB profiler) via POST /api/v2/qan/collect.
 *
 * Each row represents one query fingerprint's aggregated metrics for a
 * collection period (delta from previous snapshot, computed agent-side).
 */
export class CreateQanMetricsTable1704240000011 extends BaseClickHouseMigration {
  name = 'CreateQanMetricsTable1704240000011';
  moduleName = 'core-telemetry';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating qan_metrics table...');
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.qan_metrics (
          -- Period
          period_start         DateTime64(3),
          period_length_secs   UInt32,

          -- Identity
          agent_id             String,
          agent_type           LowCardinality(String),
          query_id             String,
          fingerprint          String,
          example              String DEFAULT '',
          example_truncated    UInt8 DEFAULT 0,
          tables               Array(String) DEFAULT [],

          -- Dimensions
          database_name        LowCardinality(String) DEFAULT '',
          schema_name          LowCardinality(String) DEFAULT '',
          username             LowCardinality(String) DEFAULT '',
          client_host          LowCardinality(String) DEFAULT '',

          -- Common metrics (all delta-from-previous-snapshot)
          num_queries              Float64,
          m_query_time_cnt         Float64,
          m_query_time_sum         Float64,
          m_query_time_min         Float64,
          m_query_time_max         Float64,
          m_query_time_p99         Float64,
          num_queries_with_warnings Float64 DEFAULT 0,
          num_queries_with_errors   Float64 DEFAULT 0,

          -- DB-specific metrics (JSON string for flexibility)
          db_specific           String DEFAULT '{}',

          -- Labels
          labels                Map(String, String) DEFAULT map(),

          -- Org context (filled by platform from API key)
          organization_id       String,
          workspace_id          String DEFAULT '',
          tenant_id             String DEFAULT ''
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(period_start)
        ORDER BY (agent_id, agent_type, database_name, query_id, period_start)
        TTL ${rawRetentionTtlExpression("period_start")}
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: 'idx_qan_period_start', column: 'period_start', type: 'minmax' },
      { name: 'idx_qan_agent_id', column: 'agent_id', type: 'bloom_filter' },
      { name: 'idx_qan_agent_type', column: 'agent_type', type: 'set(16)' },
      { name: 'idx_qan_query_id', column: 'query_id', type: 'bloom_filter' },
      { name: 'idx_qan_database', column: 'database_name', type: 'set(128)' },
      { name: 'idx_qan_username', column: 'username', type: 'set(64)' },
      { name: 'idx_qan_org', column: 'organization_id', type: 'bloom_filter' },
    ];
    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.qan_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }
    this.log('qan_metrics table created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.qan_metrics` });
  }
}
