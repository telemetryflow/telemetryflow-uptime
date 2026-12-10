import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateRdsMysqlEventsTable1724004000012 extends BaseClickHouseMigration {
  name = "CreateRdsMysqlEventsTable1724004000012";
  moduleName = "monitoring-db-aws-rds-mysql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_rds_mysql_events table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_rds_mysql_events (
          organization_id      String,
          workspace_id         String,
          instance_id          LowCardinality(String),
          db_instance_identifier LowCardinality(String),
          source_type          LowCardinality(String),
          event_category       LowCardinality(String),
          message              String,
          timestamp            DateTime64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    this.log("db_rds_mysql_events table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_rds_mysql_events` });
  }
}
