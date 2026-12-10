import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '../../../../../../../database/shared/BaseClickHouseMigration';

/**
 * Service Map Interval Views
 *
 * Adds 5m, 15m, and 6h materialized views to fill interval gaps
 * between existing 1h and 1d views.
 */
export class AddServiceMapIntervalViews1720000000011 extends BaseClickHouseMigration {
  name = 'AddServiceMapIntervalViews1720000000011';
  moduleName = 'monitoring-service-map';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating service_map_metrics 5m, 15m, 6h interval views...');

    // 5-minute rollup
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.service_map_metrics_5m
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(five_minutes)
        ORDER BY (organization_id, service_id, service_name, service_type, five_minutes)
        AS SELECT
          organization_id,
          service_id,
          service_name,
          service_type,
          toStartOfFiveMinutes(timestamp) AS five_minutes,
          avg(health_score) AS avg_health_score,
          avg(uptime) AS avg_uptime,
          avg(avg_latency) AS avg_latency,
          avg(error_rate) AS avg_error_rate,
          avg(request_rate) AS avg_request_rate,
          count() AS sample_count
        FROM ${database}.service_map_metrics
        GROUP BY organization_id, service_id, service_name, service_type, five_minutes
      `,
    });

    // 15-minute rollup
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.service_map_metrics_15m
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(fifteen_minutes)
        ORDER BY (organization_id, service_id, service_name, service_type, fifteen_minutes)
        AS SELECT
          organization_id,
          service_id,
          service_name,
          service_type,
          toStartOfFifteenMinutes(timestamp) AS fifteen_minutes,
          avg(health_score) AS avg_health_score,
          avg(uptime) AS avg_uptime,
          avg(avg_latency) AS avg_latency,
          avg(error_rate) AS avg_error_rate,
          avg(request_rate) AS avg_request_rate,
          count() AS sample_count
        FROM ${database}.service_map_metrics
        GROUP BY organization_id, service_id, service_name, service_type, fifteen_minutes
      `,
    });

    // 6-hour rollup
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.service_map_metrics_6h
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(six_hours)
        ORDER BY (organization_id, service_id, service_name, service_type, six_hours)
        AS SELECT
          organization_id,
          service_id,
          service_name,
          service_type,
          toStartOfInterval(timestamp, INTERVAL 6 HOUR) AS six_hours,
          avg(health_score) AS avg_health_score,
          avg(uptime) AS avg_uptime,
          avg(avg_latency) AS avg_latency,
          avg(error_rate) AS avg_error_rate,
          avg(request_rate) AS avg_request_rate,
          count() AS sample_count
        FROM ${database}.service_map_metrics
        GROUP BY organization_id, service_id, service_name, service_type, six_hours
      `,
    });

    this.log('Service map metrics interval views created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Dropping service_map_metrics interval views...');
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.service_map_metrics_6h` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.service_map_metrics_15m` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.service_map_metrics_5m` });
    this.log('Service map metrics interval views dropped');
  }
}
