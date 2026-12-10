import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * NATS JetStream Monitoring — Metrics Table
 *
 * Stores raw time-series metrics scraped from monitored NATS JetStream instances
 * (streams, consumers, messages, bytes pending, API totals, errors, etc.).
 *
 * TTL: 30 days (raw data).
 */
export class CreateNatsJetstreamMetricsTable extends BaseClickHouseMigration {
  name = 'CreateNatsJetstreamMetricsTable';
  moduleName = 'monitoring-queue-nats-jetstream';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_nats_jetstream_metrics table...');

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_nats_jetstream_metrics (
          timestamp         DateTime64(3),
          instance_id       String,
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
      { name: 'idx_nats_js_metrics_timestamp', column: 'timestamp', type: 'minmax' },
      { name: 'idx_nats_js_metrics_instance_id', column: 'instance_id', type: 'bloom_filter' },
      { name: 'idx_nats_js_metrics_metric_name', column: 'metric_name', type: 'set(128)' },
      { name: 'idx_nats_js_metrics_org_id', column: 'organization_id', type: 'bloom_filter' },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_nats_jetstream_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log('db_nats_jetstream_metrics table created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Dropping db_nats_jetstream_metrics table...');
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_nats_jetstream_metrics`,
    });
    this.log('db_nats_jetstream_metrics table dropped');
  }
}
