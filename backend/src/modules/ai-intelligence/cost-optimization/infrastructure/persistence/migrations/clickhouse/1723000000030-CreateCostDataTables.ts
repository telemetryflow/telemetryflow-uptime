import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateCostDataTables1723000000030 extends BaseClickHouseMigration {
  name = "CreateCostDataTables1723000000030";
  moduleName = "ai-intelligence";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    await this.createDatabaseIfNotExists(client, database);

    await this.createTableIfNotExists(
      client,
      database,
      "cost_data",
      `
      CREATE TABLE IF NOT EXISTS ${database}.cost_data (
        organization_id   String,
        workspace_id      Nullable(String),
        cloud_account_id  String,
        provider          LowCardinality(String),
        timestamp         DateTime,
        service_name      LowCardinality(String),
        service_category  LowCardinality(String),
        region            LowCardinality(String),
        resource_id       String,
        usage_amount      Float64,
        usage_unit        LowCardinality(String),
        cost_amount       Float64,
        cost_currency     LowCardinality(String),
        cost_usd          Float64,
        pricing_model     LowCardinality(String),
        allocation_tags   Map(String, String)
      )
      ENGINE = MergeTree()
      PARTITION BY toYYYYMM(timestamp)
      ORDER BY (organization_id, provider, service_name, timestamp)
      TTL toDate(timestamp) + INTERVAL 730 DAY
      SETTINGS index_granularity = 8192
      `,
    );

    await this.createTableIfNotExists(
      client,
      database,
      "cost_data_daily_mv",
      `
      CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.cost_data_daily_mv
      ENGINE = SummingMergeTree()
      PARTITION BY toYYYYMM(day)
      ORDER BY (organization_id, provider, service_name, region, pricing_model, service_category, cloud_account_id, day)
      AS SELECT
        organization_id,
        provider,
        service_name,
        service_category,
        region,
        pricing_model,
        cloud_account_id,
        toDate(timestamp) AS day,
        sum(cost_usd)       AS total_cost_usd,
        sum(usage_amount)   AS total_usage,
        count()             AS line_count
      FROM ${database}.cost_data
      GROUP BY organization_id, provider, service_name, service_category, region, pricing_model, cloud_account_id, day
      `,
    );

    await this.createTableIfNotExists(
      client,
      database,
      "cost_data_monthly_mv",
      `
      CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.cost_data_monthly_mv
      ENGINE = SummingMergeTree()
      PARTITION BY toYear(month)
      ORDER BY (organization_id, provider, service_name, region, pricing_model, service_category, cloud_account_id, month)
      AS SELECT
        organization_id,
        provider,
        service_name,
        service_category,
        region,
        pricing_model,
        cloud_account_id,
        toStartOfMonth(timestamp) AS month,
        sum(cost_usd)              AS total_cost_usd,
        sum(usage_amount)          AS total_usage,
        count()                    AS line_count
      FROM ${database}.cost_data
      GROUP BY organization_id, provider, service_name, service_category, region, pricing_model, cloud_account_id, month
      `,
    );
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await this.dropTableIfExists(client, database, "cost_data_monthly_mv");
    await this.dropTableIfExists(client, database, "cost_data_daily_mv");
    await this.dropTableIfExists(client, database, "cost_data");
  }
}
