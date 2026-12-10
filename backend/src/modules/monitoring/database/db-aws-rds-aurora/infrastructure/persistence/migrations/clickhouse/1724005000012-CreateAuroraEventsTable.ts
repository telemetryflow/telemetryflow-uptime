import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * DB Aurora Monitoring — Events Table
 *
 * Stores lifecycle and operational events from AWS RDS Aurora clusters
 * (failovers, scaling, maintenance, backups, alerts, etc.).
 *
 * TTL: 90 days
 */
export class CreateAuroraEventsTable1724005000012 extends BaseClickHouseMigration {
  name = "CreateAuroraEventsTable1724005000012";
  moduleName = "monitoring-db-aws-rds-aurora";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_aurora_events table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_aurora_events (
          organization_id     String,
          cluster_identifier  String,
          event_type          LowCardinality(String),
          event_data          String,
          severity            LowCardinality(String),
          timestamp           DateTime64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, cluster_identifier, event_type, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Secondary indexes for common filter patterns
    const indexes = [
      { name: "idx_aurora_events_timestamp",          column: "timestamp",          type: "minmax" },
      { name: "idx_aurora_events_cluster_identifier", column: "cluster_identifier", type: "bloom_filter" },
      { name: "idx_aurora_events_event_type",         column: "event_type",         type: "set(32)" },
      { name: "idx_aurora_events_severity",           column: "severity",           type: "set(8)" },
      { name: "idx_aurora_events_org_id",             column: "organization_id",    type: "bloom_filter" },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_aurora_events ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log("db_aurora_events table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_aurora_events table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_aurora_events`,
    });
    this.log("db_aurora_events table dropped");
  }
}
