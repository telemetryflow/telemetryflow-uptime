import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB MongoDB Community Monitoring -- Queries Table
 *
 * Stores individual query execution records harvested from the monitored
 * MongoDB instance's profiler / slow query log.
 *
 * TTL: 30 days (raw query data -- rolled up into _1h / _1d aggregates).
 */
export class CreateDbMongodbQueries1724002000012 extends BaseClickHouseMigration {
  name = "CreateDbMongodbQueries1724002000012";
  moduleName = "monitoring-db-mongodb-community";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mongodb_queries table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mongodb_queries (
          timestamp           DateTime64(3),
          organization_id     String,
          workspace_id        String,
          instance_id         String,
          database            LowCardinality(String),
          collection          String,
          operation           LowCardinality(String),
          fingerprint         String,
          millis              Float64,
          docs_examined       UInt64,
          keys_examined       UInt64,
          docs_returned       UInt64,
          labels              Map(String, String)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, fingerprint, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Secondary indexes
    const indexes = [
      { name: "idx_mongo_queries_timestamp", column: "timestamp", type: "minmax" },
      { name: "idx_mongo_queries_instance_id", column: "instance_id", type: "bloom_filter" },
      { name: "idx_mongo_queries_fingerprint", column: "fingerprint", type: "bloom_filter" },
      { name: "idx_mongo_queries_org_id", column: "organization_id", type: "bloom_filter" },
      { name: "idx_mongo_queries_database", column: "database", type: "set(32)" },
      { name: "idx_mongo_queries_operation", column: "operation", type: "set(16)" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_mongodb_queries ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_mongodb_queries table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_mongodb_queries table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_mongodb_queries`,
    });
    this.log("db_mongodb_queries table dropped");
  }
}
