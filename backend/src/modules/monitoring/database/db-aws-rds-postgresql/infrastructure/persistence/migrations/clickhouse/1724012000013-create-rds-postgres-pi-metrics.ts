import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB AWS RDS PostgreSQL Monitoring — Performance Insights Metrics Table
 *
 * Stores Performance Insights (PI) dimensional metrics for RDS PostgreSQL
 * instances, including counters like db.load, db.latency, etc. broken down
 * by dimensions (query, wait_event, user, host).
 *
 * TTL: 30 days
 */
export class CreateRdsPostgresPiMetricsTable1724012000013 extends BaseClickHouseMigration {
  name = "CreateRdsPostgresPiMetricsTable1724012000013";
  moduleName = "monitoring-db-aws-rds-postgresql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_rds_postgresql_pi_metrics table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_rds_postgresql_pi_metrics (
          timestamp       DateTime64(3),
          organization_id String,
          instance_id     String,
          metric          LowCardinality(String),
          dimension_group LowCardinality(String),
          dimension_value String,
          value           Float64
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric, dimension_group, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Secondary indexes for common filter patterns
    const indexes = [
      { name: "idx_rds_pg_pi_timestamp",        column: "timestamp",       type: "minmax" },
      { name: "idx_rds_pg_pi_instance_id",       column: "instance_id",     type: "bloom_filter" },
      { name: "idx_rds_pg_pi_metric",            column: "metric",          type: "set(32)" },
      { name: "idx_rds_pg_pi_dimension_group",   column: "dimension_group", type: "set(16)" },
      { name: "idx_rds_pg_pi_dimension_value",   column: "dimension_value", type: "bloom_filter" },
      { name: "idx_rds_pg_pi_org_id",            column: "organization_id", type: "bloom_filter" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_rds_postgresql_pi_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_rds_postgresql_pi_metrics table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_rds_postgresql_pi_metrics table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_rds_postgresql_pi_metrics`,
    });
    this.log("db_rds_postgresql_pi_metrics table dropped");
  }
}
