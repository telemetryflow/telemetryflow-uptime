import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB MongoDB Community Monitoring -- Metrics Table
 *
 * Stores raw time-series metrics scraped from monitored MongoDB Community
 * instances (connections, opcounters, memory, replication lag, WiredTiger, etc.).
 *
 * TTL: 7 days (raw data -- rolled up into _1m / _1h / _1d aggregates).
 */
export class CreateDbMongodbMetrics1724002000010 extends BaseClickHouseMigration {
  name = "CreateDbMongodbMetrics1724002000010";
  moduleName = "monitoring-db-mongodb-community";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mongodb_metrics table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mongodb_metrics (
          timestamp         DateTime64(3),
          organization_id   String,
          workspace_id      String,
          instance_id       String,
          replica_set       String,
          member_state      LowCardinality(String),
          metric_name       LowCardinality(String),
          metric_value      Float64,
          labels            Map(String, String)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 7 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Secondary indexes for common filter patterns
    const indexes = [
      { name: "idx_mongo_metrics_timestamp", column: "timestamp", type: "minmax" },
      { name: "idx_mongo_metrics_instance_id", column: "instance_id", type: "bloom_filter" },
      { name: "idx_mongo_metrics_metric_name", column: "metric_name", type: "set(64)" },
      { name: "idx_mongo_metrics_org_id", column: "organization_id", type: "bloom_filter" },
      { name: "idx_mongo_metrics_replica_set", column: "replica_set", type: "bloom_filter" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_mongodb_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_mongodb_metrics table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_mongodb_metrics table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_mongodb_metrics`,
    });
    this.log("db_mongodb_metrics table dropped");
  }
}
