import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * Queueing Confluent Kafka Monitoring — Metrics Table
 *
 * Stores raw time-series metrics scraped from monitored Confluent Kafka queueing instances
 * (brokers online, consumers, producers, messages/sec, throughput, ISR, etc.).
 *
 * TTL: 7 days (raw data).
 */
export class CreateQueueConfluentKafkaMetrics1723005001 extends BaseClickHouseMigration {
  name = 'CreateQueueConfluentKafkaMetrics1723005001';
  moduleName = 'monitoring-queueing-confluent-kafka';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_confluent_kafka_metrics table...');

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_confluent_kafka_metrics (
          timestamp         DateTime64(3),
          organization_id   String,
          workspace_id      String DEFAULT '',
          tenant_id         String DEFAULT '',
          instance_id       String,
          host              String DEFAULT '',
          metric_name       LowCardinality(String),
          value             Float64,
          labels            String DEFAULT '{}'
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 7 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: 'idx_confluent_kafka_metrics_timestamp', column: 'timestamp', type: 'minmax' },
      { name: 'idx_confluent_kafka_metrics_instance_id', column: 'instance_id', type: 'bloom_filter' },
      { name: 'idx_confluent_kafka_metrics_metric_name', column: 'metric_name', type: 'set(128)' },
      { name: 'idx_confluent_kafka_metrics_org_id', column: 'organization_id', type: 'bloom_filter' },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_confluent_kafka_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log('db_confluent_kafka_metrics table created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Dropping db_confluent_kafka_metrics table...');
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_confluent_kafka_metrics`,
    });
    this.log('db_confluent_kafka_metrics table dropped');
  }
}
