import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbMysqlQueries1hView1724200000015 extends BaseClickHouseMigration {
  name = "CreateDbMysqlQueries1hView1724200000015";
  moduleName = "monitoring-db-mysql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mysql_queries_1h materialized view...");
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.db_mysql_queries_1h
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, digest, workspace_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 365 DAY
        AS SELECT
          toStartOfHour(timestamp) AS timestamp,
          organization_id,
          workspace_id,
          instance_id,
          digest,
          any(digest_text) AS digest_text,
          any(schema_name) AS schema_name,
          sum(calls) AS calls,
          sum(total_time_us) AS total_time_us,
          max(max_time_us) AS max_time_us,
          sum(rows_sent) AS rows_sent,
          sum(rows_examined) AS rows_examined,
          sum(rows_affected) AS rows_affected,
          sum(tmp_disk_tables) AS tmp_disk_tables,
          min(first_seen) AS first_seen,
          max(last_seen) AS last_seen
        FROM ${database}.db_mysql_queries
        GROUP BY timestamp, organization_id, workspace_id, instance_id, digest
      `,
    });
    this.log("db_mysql_queries_1h view created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.db_mysql_queries_1h`,
    });
  }
}
