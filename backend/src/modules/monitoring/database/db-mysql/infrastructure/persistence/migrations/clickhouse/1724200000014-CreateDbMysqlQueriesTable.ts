import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbMysqlQueriesTable1724200000014 extends BaseClickHouseMigration {
  name = "CreateDbMysqlQueriesTable1724200000014";
  moduleName = "monitoring-db-mysql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mysql_queries table...");
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mysql_queries (
          timestamp         DateTime64(3),
          organization_id   String,
          workspace_id      String,
          instance_id       String,
          digest            String,
          digest_text       String,
          schema_name       LowCardinality(String),
          calls             UInt64,
          total_time_us     UInt64,
          avg_time_us       Float64,
          max_time_us       UInt64,
          rows_sent         UInt64,
          rows_examined     UInt64,
          rows_affected     UInt64,
          tmp_tables        UInt64,
          tmp_disk_tables   UInt64,
          no_index_used     UInt8,
          no_good_index_used UInt8,
          sort_rows         UInt64,
          first_seen        DateTime64(3),
          last_seen         DateTime64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, digest, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });
    this.log("db_mysql_queries table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_mysql_queries`,
    });
  }
}
