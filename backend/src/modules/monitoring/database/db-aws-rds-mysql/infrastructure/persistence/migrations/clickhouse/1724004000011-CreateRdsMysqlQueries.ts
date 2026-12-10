import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateRdsMysqlQueriesTable1724004000011 extends BaseClickHouseMigration {
  name = "CreateRdsMysqlQueriesTable1724004000011";
  moduleName = "monitoring-db-aws-rds-mysql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_rds_mysql_queries table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_rds_mysql_queries (
          organization_id      String,
          workspace_id         String,
          instance_id          LowCardinality(String),
          db_instance_identifier LowCardinality(String),
          query_digest         String,
          query_text           String,
          schema_name          Nullable(String),
          user                 Nullable(String),
          source               LowCardinality(String),
          exec_count           UInt64,
          total_latency_ms     Float64,
          avg_latency_ms       Float64,
          max_latency_ms       Float64,
          rows_examined        UInt64,
          rows_sent            UInt64,
          lock_time_ms         Float64,
          full_scans           UInt64,
          tmp_tables           UInt64,
          tmp_disk_tables      UInt64,
          sort_merge_passes    UInt64,
          no_index_used        UInt64,
          timestamp            DateTime64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, source, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    this.log("db_rds_mysql_queries table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_rds_mysql_queries` });
  }
}
