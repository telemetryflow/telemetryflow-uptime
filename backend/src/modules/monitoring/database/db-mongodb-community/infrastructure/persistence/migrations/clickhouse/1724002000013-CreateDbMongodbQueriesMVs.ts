import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB MongoDB Community Monitoring -- Queries Rollup Materialized Views
 *
 * Creates two pre-aggregated target tables and the MVs that populate them:
 *   - db_mongodb_queries_1h  -> 1-hour rollup, TTL 90 days
 *   - db_mongodb_queries_1d  -> 1-day  rollup, TTL 365 days
 */
export class CreateDbMongodbQueriesMv1724002000013 extends BaseClickHouseMigration {
  name = "CreateDbMongodbQueriesMv1724002000013";
  moduleName = "monitoring-db-mongodb-community";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_mongodb_queries rollup tables and MVs...");

    // -------------------------------------------------------------------------
    // Hourly aggregated queries target table
    // -------------------------------------------------------------------------
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mongodb_queries_1h (
          timestamp           DateTime,
          organization_id     String,
          workspace_id        String,
          instance_id         String,
          database            LowCardinality(String),
          collection          String,
          operation           LowCardinality(String),
          fingerprint         String,
          total_count         UInt64,
          sum_millis          Float64,
          min_millis          Float64,
          max_millis          Float64,
          avg_millis          Float64,
          sum_docs_examined   UInt64,
          sum_keys_examined   UInt64,
          sum_docs_returned   UInt64
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, fingerprint, timestamp)
        TTL timestamp + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // MV: raw -> hourly aggregate
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_mongodb_queries_1h
        TO ${database}.db_mongodb_queries_1h AS
        SELECT
          toStartOfHour(timestamp)            AS timestamp,
          organization_id,
          workspace_id,
          instance_id,
          database,
          any(collection)                     AS collection,
          operation,
          fingerprint,
          count()                             AS total_count,
          sum(millis)                         AS sum_millis,
          min(millis)                         AS min_millis,
          max(millis)                         AS max_millis,
          avg(millis)                         AS avg_millis,
          sum(docs_examined)                  AS sum_docs_examined,
          sum(keys_examined)                  AS sum_keys_examined,
          sum(docs_returned)                  AS sum_docs_returned
        FROM ${database}.db_mongodb_queries
        GROUP BY timestamp, organization_id, workspace_id, instance_id, database, operation, fingerprint
      `,
    });

    // -------------------------------------------------------------------------
    // Daily aggregated queries target table
    // -------------------------------------------------------------------------
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_mongodb_queries_1d (
          timestamp           DateTime,
          organization_id     String,
          workspace_id        String,
          instance_id         String,
          database            LowCardinality(String),
          operation           LowCardinality(String),
          fingerprint         String,
          total_count         UInt64,
          sum_millis          Float64,
          min_millis          Float64,
          max_millis          Float64,
          avg_millis          Float64,
          sum_docs_examined   UInt64,
          sum_keys_examined   UInt64,
          sum_docs_returned   UInt64
        )
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, fingerprint, workspace_id, database, operation, timestamp)
        TTL timestamp + INTERVAL 365 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // MV: raw -> daily aggregate
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_db_mongodb_queries_1d
        TO ${database}.db_mongodb_queries_1d AS
        SELECT
          toStartOfDay(timestamp)             AS timestamp,
          organization_id,
          workspace_id,
          instance_id,
          database,
          operation,
          fingerprint,
          count()                             AS total_count,
          sum(millis)                         AS sum_millis,
          min(millis)                         AS min_millis,
          max(millis)                         AS max_millis,
          avg(millis)                         AS avg_millis,
          sum(docs_examined)                  AS sum_docs_examined,
          sum(keys_examined)                  AS sum_keys_examined,
          sum(docs_returned)                  AS sum_docs_returned
        FROM ${database}.db_mongodb_queries
        GROUP BY timestamp, organization_id, workspace_id, instance_id, database, operation, fingerprint
      `,
    });

    this.log("db_mongodb_queries rollup tables and MVs created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_mongodb_queries rollup tables and MVs...");

    for (const view of [
      "mv_db_mongodb_queries_1d",
      "mv_db_mongodb_queries_1h",
    ]) {
      await client.command({ query: `DROP VIEW IF EXISTS ${database}.${view}` });
    }

    for (const table of [
      "db_mongodb_queries_1d",
      "db_mongodb_queries_1h",
    ]) {
      await client.command({ query: `DROP TABLE IF EXISTS ${database}.${table}` });
    }

    this.log("db_mongodb_queries rollup tables and MVs dropped");
  }
}
