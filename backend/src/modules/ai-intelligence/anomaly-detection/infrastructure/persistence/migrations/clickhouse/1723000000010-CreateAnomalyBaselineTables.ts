/**
 * Create Anomaly Baseline Tables (ClickHouse)
 * TTL: 90 days
 */
import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateAnomalyBaselineTables1723000000010 extends BaseClickHouseMigration {
  name = "CreateAnomalyBaselineTables1723000000010";
  moduleName = "ai-intelligence";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    await this.createDatabaseIfNotExists(client, database);

    await this.createTableIfNotExists(
      client,
      database,
      "anomaly_baselines",
      `
      CREATE TABLE IF NOT EXISTS ${database}.anomaly_baselines (
        organization_id   String,
        detection_rule_id String,
        metric_name       String,
        day_of_week       UInt8,
        hour_of_day       UInt8,
        mean              Float64,
        stddev            Float64,
        median            Float64,
        p05               Float64,
        p95               Float64,
        iqr               Float64,
        sample_count      UInt64,
        computed_at       DateTime64(3, 'UTC')
      )
      ENGINE = ReplacingMergeTree(computed_at)
      PARTITION BY toYYYYMM(computed_at)
      ORDER BY (organization_id, detection_rule_id, day_of_week, hour_of_day)
      TTL toDate(computed_at) + INTERVAL 90 DAY
      SETTINGS index_granularity = 8192
      `,
    );
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await this.dropTableIfExists(client, database, "anomaly_baselines");
  }
}
