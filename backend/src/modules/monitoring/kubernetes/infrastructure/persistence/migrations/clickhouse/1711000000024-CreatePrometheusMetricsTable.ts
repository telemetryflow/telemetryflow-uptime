import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * Prometheus remote_write metrics storage.
 *
 * Receives metrics from any Prometheus instance (kube-state-metrics, node-exporter,
 * apiserver, CoreDNS, etc.) via the POST /v1/prometheus/write endpoint.
 *
 * Label filtering examples:
 *   API Server → WHERE labels['job'] = 'apiserver'
 *   CoreDNS    → WHERE labels['job'] = 'coredns'
 *   node-exporter → WHERE labels['job'] = 'node-exporter'
 */
export class CreatePrometheusMetricsTable1711000000024 extends BaseClickHouseMigration {
  name = "CreatePrometheusMetricsTable1711000000024";
  moduleName = "monitoring-kubernetes";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating prometheus_metrics table...");

    // Raw ingest table
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.prometheus_metrics (
          timestamp     DateTime64(3),
          metric_name   LowCardinality(String),
          labels        Map(String, String),
          value         Float64,
          organization_id String DEFAULT '',
          workspace_id    String DEFAULT '',
          tenant_id       String DEFAULT ''
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // 1-minute rollup MV
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.prometheus_metrics_1m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(one_minute)
        ORDER BY (metric_name, labels, organization_id, one_minute)
        TTL toDateTime(one_minute) + INTERVAL 7 DAY
        AS
        SELECT
          toStartOfMinute(timestamp)   AS one_minute,
          metric_name,
          labels,
          organization_id,
          avgState(value)   AS avg_value,
          minState(value)   AS min_value,
          maxState(value)   AS max_value,
          countState()      AS sample_count
        FROM ${database}.prometheus_metrics
        GROUP BY one_minute, metric_name, labels, organization_id
      `,
    });

    // 1-hour rollup MV
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.prometheus_metrics_1h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(hour)
        ORDER BY (metric_name, labels, organization_id, hour)
        TTL toDateTime(hour) + INTERVAL 30 DAY
        AS
        SELECT
          toStartOfHour(timestamp)     AS hour,
          metric_name,
          labels,
          organization_id,
          avgState(value)   AS avg_value,
          minState(value)   AS min_value,
          maxState(value)   AS max_value,
          countState()      AS sample_count
        FROM ${database}.prometheus_metrics
        GROUP BY hour, metric_name, labels, organization_id
      `,
    });

    // Daily rollup MV
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.prometheus_metrics_1d
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(day)
        ORDER BY (metric_name, labels, organization_id, day)
        TTL toDateTime(day) + INTERVAL 90 DAY
        AS
        SELECT
          toStartOfDay(timestamp)      AS day,
          metric_name,
          labels,
          organization_id,
          avgState(value)   AS avg_value,
          minState(value)   AS min_value,
          maxState(value)   AS max_value,
          countState()      AS sample_count
        FROM ${database}.prometheus_metrics
        GROUP BY day, metric_name, labels, organization_id
      `,
    });

    this.log("prometheus_metrics table + 3 MVs created.");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.prometheus_metrics_1d`,
    });
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.prometheus_metrics_1h`,
    });
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.prometheus_metrics_1m`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.prometheus_metrics`,
    });
  }
}
