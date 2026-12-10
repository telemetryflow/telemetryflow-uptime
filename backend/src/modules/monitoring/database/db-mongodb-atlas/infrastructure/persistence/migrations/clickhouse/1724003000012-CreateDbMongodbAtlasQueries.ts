import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

export class CreateDbMongodbAtlasQueries1724003000012 extends BaseClickHouseMigration {
  name = "CreateDbMongodbAtlasQueries1724003000012";
  moduleName = "monitoring-db-mongodb-atlas";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mongodb_atlas_queries table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mongodb_atlas_queries (
          timestamp            DateTime64(3),
          organization_id      String,
          workspace_id         String,
          connection_id        String,
          cluster_name         String,
          namespace            String,
          operation            LowCardinality(String),
          fingerprint          String,
          execution_time_ms    Float64,
          docs_examined        UInt64,
          docs_returned        UInt64,
          keys_examined        UInt64,
          plan_summary         String,
          client_host          String,
          labels               Map(String, String)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, workspace_id, connection_id, cluster_name, namespace, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: "idx_atlas_queries_timestamp", column: "timestamp", type: "minmax" },
      { name: "idx_atlas_queries_connection_id", column: "connection_id", type: "bloom_filter" },
      { name: "idx_atlas_queries_cluster_name", column: "cluster_name", type: "bloom_filter" },
      { name: "idx_atlas_queries_namespace", column: "namespace", type: "bloom_filter" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_mongodb_atlas_queries ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {}
    }

    this.log("db_mongodb_atlas_queries table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.db_mongodb_atlas_queries` });
  }
}
