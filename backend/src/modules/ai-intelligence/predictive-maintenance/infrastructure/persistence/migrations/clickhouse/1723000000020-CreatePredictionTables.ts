import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreatePredictionTables1723000000020 extends BaseClickHouseMigration {
  name = "CreatePredictionTables1723000000020";
  moduleName = "ai-intelligence";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    await this.createDatabaseIfNotExists(client, database);

    await this.createTableIfNotExists(
      client,
      database,
      "predictions",
      `
      CREATE TABLE IF NOT EXISTS ${database}.predictions (
        organization_id         String,
        workspace_id            Nullable(String),
        prediction_model_id     String,
        resource_type           LowCardinality(String),
        resource_identifier     String,
        algorithm               LowCardinality(String),
        horizon                 LowCardinality(String),
        predicted_value         Float64,
        failure_probability     Float64,
        time_to_failure_seconds Nullable(Float64),
        confidence_upper        Float64,
        confidence_lower        Float64,
        r_squared               Float64,
        health_score            UInt8,
        health_status           LowCardinality(String),
        labels                  Map(String, String),
        timestamp               DateTime
      )
      ENGINE = MergeTree()
      PARTITION BY toYYYYMM(timestamp)
      ORDER BY (organization_id, resource_type, timestamp)
      TTL toDate(timestamp) + INTERVAL 90 DAY
      SETTINGS index_granularity = 8192
      `,
    );

    await this.createTableIfNotExists(
      client,
      database,
      "health_scores_hourly_mv",
      `
      CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.health_scores_hourly_mv
      ENGINE = AggregatingMergeTree()
      PARTITION BY toYYYYMM(hour)
      ORDER BY (organization_id, resource_type, resource_identifier, hour)
      TTL toDate(hour) + INTERVAL 90 DAY
      AS
      SELECT
        organization_id,
        resource_type,
        resource_identifier,
        toStartOfHour(timestamp) AS hour,
        avgState(health_score)   AS avg_health_score,
        minState(health_score)   AS min_health_score,
        maxState(health_score)   AS max_health_score,
        countState()             AS prediction_count
      FROM ${database}.predictions
      GROUP BY organization_id, resource_type, resource_identifier, hour
      `,
    );
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.health_scores_hourly_mv` });
    await this.dropTableIfExists(client, database, "predictions");
  }
}
