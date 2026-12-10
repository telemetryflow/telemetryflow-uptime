/**
 * Create Anomaly Event Tables (ClickHouse)
 * TTL: 180 days for raw events
 */
import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateAnomalyEventTables1723000000011 extends BaseClickHouseMigration {
  name = "CreateAnomalyEventTables1723000000011";
  moduleName = "ai-intelligence";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    await this.createDatabaseIfNotExists(client, database);

    // Raw anomaly events table
    await this.createTableIfNotExists(
      client,
      database,
      "anomaly_events",
      `
      CREATE TABLE IF NOT EXISTS ${database}.anomaly_events (
        id                   UUID DEFAULT generateUUIDv4(),
        organization_id      String,
        workspace_id         String DEFAULT '',
        detection_rule_id    String,
        metric_name          String,
        signal_type          LowCardinality(String),
        observed_value       Float64,
        expected_value       Float64,
        anomaly_score        Float64,
        z_score              Float64,
        sigma_level          Float64,
        severity             LowCardinality(String),
        detection_method     LowCardinality(String),
        labels               Map(String, String),
        resource_attributes  Map(String, String),
        correlated_signals   Array(String),
        llm_analysis         Nullable(String),
        timestamp            DateTime64(3, 'UTC')
      )
      ENGINE = MergeTree()
      PARTITION BY toYYYYMM(timestamp)
      ORDER BY (organization_id, detection_rule_id, timestamp)
      TTL toDate(timestamp) + INTERVAL 180 DAY
      SETTINGS index_granularity = 8192
      `,
    );

    // Hourly materialized view
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.anomaly_events_hourly_mv
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (organization_id, detection_rule_id, severity, signal_type, hour)
        TTL toDate(hour) + INTERVAL 90 DAY
        AS SELECT
          organization_id,
          detection_rule_id,
          severity,
          signal_type,
          toStartOfHour(timestamp) AS hour,
          countState() AS event_count_state,
          avgState(anomaly_score) AS avg_score_state,
          maxState(anomaly_score) AS max_score_state
        FROM ${database}.anomaly_events
        GROUP BY organization_id, detection_rule_id, severity, signal_type, hour
      `,
    });
    this.log(`Created view: ${database}.anomaly_events_hourly_mv`);

    // Daily materialized view
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.anomaly_events_daily_mv
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(day)
        ORDER BY (organization_id, detection_rule_id, severity, signal_type, day)
        TTL toDate(day) + INTERVAL 365 DAY
        AS SELECT
          organization_id,
          detection_rule_id,
          severity,
          signal_type,
          toDate(timestamp) AS day,
          count() AS event_count,
          sum(anomaly_score) AS total_score
        FROM ${database}.anomaly_events
        GROUP BY organization_id, detection_rule_id, severity, signal_type, day
      `,
    });
    this.log(`Created view: ${database}.anomaly_events_daily_mv`);
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await this.dropViewIfExists(client, database, "anomaly_events_daily_mv");
    await this.dropViewIfExists(client, database, "anomaly_events_hourly_mv");
    await this.dropTableIfExists(client, database, "anomaly_events");
  }
}
