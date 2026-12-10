import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateRdsMysqlPiMetricsTable1724004000013 extends BaseClickHouseMigration {
  name = "CreateRdsMysqlPiMetricsTable1724004000013";
  moduleName = "monitoring-db-aws-rds-mysql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_rds_mysql_pi_metrics table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_rds_mysql_pi_metrics (
          organization_id      String,
          workspace_id         String,
          instance_id          LowCardinality(String),
          db_instance_identifier LowCardinality(String),
          metric               LowCardinality(String),
          dimension_group      LowCardinality(String),
          dimension_value      String,
          value                Float64,
          timestamp            DateTime64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric, dimension_group, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    this.log("db_rds_mysql_pi_metrics table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_rds_mysql_pi_metrics` });
  }
}
