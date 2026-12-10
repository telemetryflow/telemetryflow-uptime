/**
 * Cardinality Migration (ClickHouse): filter_usage_stats
 * Timestamp: 1727000000102 (Cardinality module range 1727*)
 *
 * Per org × table × column filter-usage statistics mined from
 * system.query_log (Wave 2). Column statistics ONLY — no SQL text, bind
 * values, or user identifiers are persisted (Audy privacy gate).
 *
 * Runtime-verified against live ClickHouse 26.7 (telemetryflow_db).
 */

import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '../../../../../../database/shared/BaseClickHouseMigration';

export class CreateFilterUsageStatsTable1727000000102 extends BaseClickHouseMigration {
  name = 'CreateFilterUsageStatsTable1727000000102';
  moduleName = 'cardinality';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    await this.createDatabaseIfNotExists(client, database);

    const createTableQuery = `
      CREATE TABLE IF NOT EXISTS ${database}.filter_usage_stats (
        organization_id     UUID,
        table_name          LowCardinality(String),
        column_name         LowCardinality(String),
        interval_start      DateTime64(3),
        filter_query_count  UInt64,
        avg_selectivity_est Float64,
        p95_scan_rows       UInt64,
        created_at          DateTime64(3) DEFAULT now64(3)
      )
      ENGINE = MergeTree()
      PARTITION BY toYYYYMM(interval_start)
      ORDER BY (organization_id, table_name, column_name, interval_start)
      TTL toDateTime(interval_start) + INTERVAL 90 DAY
      SETTINGS index_granularity = 8192
    `;

    await this.createTableIfNotExists(client, database, 'filter_usage_stats', createTableQuery);
    this.log('filter_usage_stats ready');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await this.dropTableIfExists(client, database, 'filter_usage_stats');
  }
}
