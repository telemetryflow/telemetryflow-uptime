import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '../../../../../../../database/shared/BaseClickHouseMigration';

/**
 * Service Map Metrics ClickHouse Table + Base Views
 *
 * TypeScript conversion of 001_create_service_map_metrics.sql.
 * Creates base table and existing 1h/1d materialized views.
 */
export class CreateServiceMapMetricsTable1720000000010 extends BaseClickHouseMigration {
  name = 'CreateServiceMapMetricsTable1720000000010';
  moduleName = 'monitoring-service-map';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating service_map_metrics table and base views...');

    // Base table
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.service_map_metrics (
          id UUID DEFAULT generateUUIDv4(),
          service_id UUID,
          service_name String,
          service_type LowCardinality(String),
          health_score Float32,
          uptime Float32,
          avg_latency Float32,
          error_rate Float32,
          request_rate Float32,
          timestamp DateTime64(3),
          organization_id UUID,
          workspace_id Nullable(UUID),
          metadata String DEFAULT '{}',
          created_at DateTime64(3) DEFAULT now64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, service_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Hourly aggregation
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.service_map_metrics_1h
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (organization_id, service_id, service_name, service_type, hour)
        AS SELECT
          organization_id,
          service_id,
          service_name,
          service_type,
          toStartOfHour(timestamp) AS hour,
          avg(health_score) AS avg_health_score,
          avg(uptime) AS avg_uptime,
          avg(avg_latency) AS avg_latency,
          avg(error_rate) AS avg_error_rate,
          avg(request_rate) AS avg_request_rate,
          count() AS sample_count
        FROM ${database}.service_map_metrics
        GROUP BY organization_id, service_id, service_name, service_type, hour
      `,
    });

    // Daily aggregation
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.service_map_metrics_1d
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(day)
        ORDER BY (organization_id, service_id, service_name, service_type, day)
        AS SELECT
          organization_id,
          service_id,
          service_name,
          service_type,
          toDate(timestamp) AS day,
          avg(health_score) AS avg_health_score,
          avg(uptime) AS avg_uptime,
          avg(avg_latency) AS avg_latency,
          avg(error_rate) AS avg_error_rate,
          avg(request_rate) AS avg_request_rate,
          count() AS sample_count
        FROM ${database}.service_map_metrics
        GROUP BY organization_id, service_id, service_name, service_type, day
      `,
    });

    this.log('Service map metrics table and base views created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Dropping service_map_metrics table and views...');
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.service_map_metrics_1d` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.service_map_metrics_1h` });
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.service_map_metrics` });
    this.log('Service map metrics table and views dropped');
  }
}
