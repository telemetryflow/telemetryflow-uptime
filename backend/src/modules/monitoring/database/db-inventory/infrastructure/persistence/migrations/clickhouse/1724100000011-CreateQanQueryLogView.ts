import type { ClickHouseMigration } from '@/database/shared/interfaces';
import type { ClickHouseClient } from '@clickhouse/client';

export class CreateQanQueryLogView1724100000011 implements ClickHouseMigration {
  name = 'CreateQanQueryLogView1724100000011';
  timestamp = 1724100000011;
  moduleName = 'monitoring-db-inventory';

  public async up(client: ClickHouseClient, database: string): Promise<void> {
    // View that exposes ClickHouse system.query_log in a QAN-friendly shape
    // so the platform can analyse its own query performance without the agent.
    await client.exec({
      query: `
        CREATE OR REPLACE VIEW ${database}.v_qan_clickhouse_queries AS
        SELECT
          event_time               AS timestamp,
          query_id,
          normalizeQuery(query)    AS fingerprint,
          query                    AS example,
          multiIf(length(query) > 4096, 1, 0) AS example_truncated,
          []                       AS tables,
          databases                AS database_names,
          ''                       AS schema_name,
          user                     AS username,
          client_hostname          AS client_host,
          toUInt64(1)              AS num_queries,
          toFloat64(1)             AS m_query_time_cnt,
          toFloat64(query_duration_ms) AS m_query_time_sum,
          toFloat64(query_duration_ms) AS m_query_time_min,
          toFloat64(query_duration_ms) AS m_query_time_max,
          toFloat64(query_duration_ms) AS m_query_time_p99,
          toFloat64(0)             AS num_queries_with_warnings,
          toFloat64(if(exception_code != 0, 1, 0)) AS num_queries_with_errors,
          ''                       AS db_specific,
          cast(map(), 'Map(String, String)') AS labels
        FROM system.query_log
        WHERE type = 'QueryFinish'
      `,
    });
  }

  public async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.exec({
      query: `DROP VIEW IF EXISTS ${database}.v_qan_clickhouse_queries`,
    });
  }
}
