import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB AWS RDS PostgreSQL Monitoring — Events Table
 *
 * Stores lifecycle and operational events from AWS RDS PostgreSQL instances
 * (failovers, scaling, maintenance, backups, alerts, parameter changes, etc.).
 *
 * TTL: 90 days
 */
export class CreateRdsPostgresEventsTable1724012000012 extends BaseClickHouseMigration {
  name = "CreateRdsPostgresEventsTable1724012000012";
  moduleName = "monitoring-db-aws-rds-postgresql";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_rds_postgresql_events table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_rds_postgresql_events (
          timestamp       DateTime64(3),
          organization_id String,
          instance_id     String,
          source_type     LowCardinality(String),
          event_category  LowCardinality(String),
          message         String
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, event_category, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Secondary indexes for common filter patterns
    const indexes = [
      { name: "idx_rds_pg_events_timestamp",      column: "timestamp",       type: "minmax" },
      { name: "idx_rds_pg_events_instance_id",     column: "instance_id",     type: "bloom_filter" },
      { name: "idx_rds_pg_events_source_type",     column: "source_type",     type: "set(16)" },
      { name: "idx_rds_pg_events_event_category",  column: "event_category",  type: "set(32)" },
      { name: "idx_rds_pg_events_org_id",          column: "organization_id", type: "bloom_filter" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_rds_postgresql_events ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_rds_postgresql_events table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_rds_postgresql_events table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_rds_postgresql_events`,
    });
    this.log("db_rds_postgresql_events table dropped");
  }
}
