import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbMongodbAtlasMetricsMv1724003000011 extends BaseClickHouseMigration {
  name = "CreateDbMongodbAtlasMetricsMv1724003000011";
  moduleName = "monitoring-db-mongodb-atlas";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    // 1-minute rollup
    this.log("Creating db_mongodb_atlas_metrics_1m...");
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mongodb_atlas_metrics_1m (
          timestamp            DateTime,
          organization_id      String,
          workspace_id         String,
          connection_id        String,
          cluster_name         String,
          process_id           String,
          measurement_name     LowCardinality(String),
          avg_value            Float64,
          min_value            Float64,
          max_value            Float64,
          count                UInt64
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, workspace_id, connection_id, cluster_name, process_id, measurement_name, timestamp)
        TTL timestamp + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_mongodb_atlas_metrics_1m
        TO ${database}.db_mongodb_atlas_metrics_1m AS
        SELECT
          toStartOfMinute(timestamp) AS timestamp,
          organization_id, workspace_id, connection_id, cluster_name, process_id, measurement_name,
          avg(measurement_value) AS avg_value,
          min(measurement_value) AS min_value,
          max(measurement_value) AS max_value,
          count() AS count
        FROM ${database}.db_mongodb_atlas_metrics
        GROUP BY timestamp, organization_id, workspace_id, connection_id, cluster_name, process_id, measurement_name
      `,
    });

    // 1-hour rollup
    this.log("Creating db_mongodb_atlas_metrics_1h...");
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mongodb_atlas_metrics_1h (
          timestamp            DateTime,
          organization_id      String,
          workspace_id         String,
          connection_id        String,
          cluster_name         String,
          process_id           String,
          measurement_name     LowCardinality(String),
          avg_value            Float64,
          min_value            Float64,
          max_value            Float64,
          count                UInt64
        )
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, workspace_id, connection_id, cluster_name, process_id, measurement_name, timestamp)
        TTL timestamp + INTERVAL 180 DAY
        SETTINGS index_granularity = 8192
      `,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_mongodb_atlas_metrics_1h
        TO ${database}.db_mongodb_atlas_metrics_1h AS
        SELECT
          toStartOfHour(timestamp) AS timestamp,
          organization_id, workspace_id, connection_id, cluster_name, process_id, measurement_name,
          avg(measurement_value) AS avg_value,
          min(measurement_value) AS min_value,
          max(measurement_value) AS max_value,
          count() AS count
        FROM ${database}.db_mongodb_atlas_metrics
        GROUP BY timestamp, organization_id, workspace_id, connection_id, cluster_name, process_id, measurement_name
      `,
    });

    // 1-day rollup
    this.log("Creating db_mongodb_atlas_metrics_1d...");
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mongodb_atlas_metrics_1d (
          timestamp            DateTime,
          organization_id      String,
          workspace_id         String,
          connection_id        String,
          cluster_name         String,
          process_id           String,
          measurement_name     LowCardinality(String),
          avg_value            Float64,
          min_value            Float64,
          max_value            Float64,
          count                UInt64
        )
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, workspace_id, connection_id, cluster_name, process_id, measurement_name, timestamp)
        TTL timestamp + INTERVAL 365 DAY
        SETTINGS index_granularity = 8192
      `,
    });
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_mongodb_atlas_metrics_1d
        TO ${database}.db_mongodb_atlas_metrics_1d AS
        SELECT
          toStartOfDay(timestamp) AS timestamp,
          organization_id, workspace_id, connection_id, cluster_name, process_id, measurement_name,
          avg(measurement_value) AS avg_value,
          min(measurement_value) AS min_value,
          max(measurement_value) AS max_value,
          count() AS count
        FROM ${database}.db_mongodb_atlas_metrics
        GROUP BY timestamp, organization_id, workspace_id, connection_id, cluster_name, process_id, measurement_name
      `,
    });

    this.log("MongoDB Atlas metrics MVs created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    for (const suffix of ["_1d", "_1h", "_1m"]) {
      await client.command({ query: `DROP VIEW IF EXISTS ${database}.mv_db_mongodb_atlas_metrics${suffix}` });
      await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_mongodb_atlas_metrics${suffix}` });
    }
  }
}
