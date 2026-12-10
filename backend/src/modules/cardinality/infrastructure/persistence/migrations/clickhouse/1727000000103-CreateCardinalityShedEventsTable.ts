/**
 * Cardinality Migration (ClickHouse): cardinality_shed_events
 * Timestamp: 1727000000103 (Cardinality module range 1727*)
 *
 * Discloses every T5 sampling / shed decision made by the OTLP-edge budget guard
 * (Wave 6). Shedding NEVER drops data silently — each hard-budget breach records
 * WHAT was shed (org, signal, dimension, observed vs limit, shed count) here, so
 * the sampled bucket is auditable and the UI badge can disclose sampling.
 *
 * Runtime-verify against live ClickHouse (telemetryflow_db) before "done".
 */

import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '../../../../../../database/shared/BaseClickHouseMigration';

export class CreateCardinalityShedEventsTable1727000000103 extends BaseClickHouseMigration {
  name = 'CreateCardinalityShedEventsTable1727000000103';
  moduleName = 'cardinality';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    await this.createDatabaseIfNotExists(client, database);

    const createTableQuery = `
      CREATE TABLE IF NOT EXISTS ${database}.cardinality_shed_events (
        organization_id       UUID,
        signal_type           LowCardinality(String),
        table_name            LowCardinality(String) DEFAULT '',
        dimension             String DEFAULT '',
        reason                LowCardinality(String),
        budget_limit          UInt64 DEFAULT 0,
        observed_cardinality  UInt64 DEFAULT 0,
        shed_count            UInt64 DEFAULT 0,
        sampled_bucket        String DEFAULT 't5_sampled',
        ts                    DateTime64(3) DEFAULT now64(3)
      )
      ENGINE = MergeTree()
      PARTITION BY toYYYYMM(ts)
      ORDER BY (organization_id, signal_type, ts)
      TTL toDateTime(ts) + INTERVAL 90 DAY
      SETTINGS index_granularity = 8192
    `;

    await this.createTableIfNotExists(
      client,
      database,
      'cardinality_shed_events',
      createTableQuery,
    );
    this.log('cardinality_shed_events ready');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await this.dropTableIfExists(client, database, 'cardinality_shed_events');
  }
}
