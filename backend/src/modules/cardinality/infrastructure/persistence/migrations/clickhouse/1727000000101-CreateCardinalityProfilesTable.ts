/**
 * Cardinality Migration (ClickHouse): cardinality_profiles
 * Timestamp: 1727000000101 (Cardinality module range 1727*)
 *
 * Per org × table × column cardinality profile written by the profiler
 * scheduler (Wave 1+). Stores the uniqueness estimate, 7d growth, non-null
 * ratio, and the current tier at profile time.
 *
 * Runtime-verified against live ClickHouse 26.7 (telemetryflow_db).
 */

import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '../../../../../../database/shared/BaseClickHouseMigration';

export class CreateCardinalityProfilesTable1727000000101 extends BaseClickHouseMigration {
  name = 'CreateCardinalityProfilesTable1727000000101';
  moduleName = 'cardinality';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    await this.createDatabaseIfNotExists(client, database);

    const createTableQuery = `
      CREATE TABLE IF NOT EXISTS ${database}.cardinality_profiles (
        organization_id UUID,
        table_name      LowCardinality(String),
        column_name     LowCardinality(String),
        ts              DateTime64(3),
        uniq_estimate   UInt64,
        growth_pct_7d   Float64,
        non_null_ratio  Float64,
        tier            LowCardinality(String) DEFAULT 'T4',
        created_at      DateTime64(3) DEFAULT now64(3)
      )
      ENGINE = MergeTree()
      PARTITION BY toYYYYMM(ts)
      ORDER BY (organization_id, table_name, column_name, ts)
      TTL toDateTime(ts) + INTERVAL 90 DAY
      SETTINGS index_granularity = 8192
    `;

    await this.createTableIfNotExists(client, database, 'cardinality_profiles', createTableQuery);
    this.log('cardinality_profiles ready');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await this.dropTableIfExists(client, database, 'cardinality_profiles');
  }
}
