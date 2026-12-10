import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "../../../../../../../database/shared/BaseClickHouseMigration";

/**
 * Deployment Tracking ClickHouse Migration: deployment_events
 * Timestamp: 1731000000101 (Deployment Tracking range 1731*, CH sub-range 17310*)
 *
 * Append-only timeline of deployment status transitions (guidelines §2). One row
 * per transition (queued → running → success | failed | rolled_back), driving
 * chart deploy-markers and the DORA windows. Lower-volume than error_events, so
 * MONTHLY partitions (not daily) and a 1-year TTL to retain DORA history.
 *
 * Repo conventions (backend/CLAUDE.md): `${database}.` prefix (never a hardcoded
 * db), `DateTime64(3,'UTC')`, `now64(3)` defaults, single-node `MergeTree`
 * (no `ON CLUSTER` / `ReplicatedMergeTree`). `provider` is LowCardinality(String)
 * (the provider list grows across phases — avoids enum ALTERs); `status` is a
 * fixed-lifecycle Enum8.
 */
export class CreateDeploymentEventsTable1731000000101 extends BaseClickHouseMigration {
  name = "CreateDeploymentEventsTable1731000000101";
  moduleName = "operations-deployment-tracking";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating deployment_events table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.deployment_events (
          tenant_id      LowCardinality(String),
          workspace_id   LowCardinality(String),
          project_id     UUID,
          deployment_id  UUID,
          provider       LowCardinality(String),
          external_id    String,
          service        LowCardinality(String),
          version        LowCardinality(String),
          environment    LowCardinality(String),
          status         Enum8('queued' = 1, 'running' = 2, 'success' = 3, 'failed' = 4, 'rolled_back' = 5),
          commit_sha     String,
          commit_ref     String,
          actor_hash     String,
          url            String,
          event_time     DateTime64(3, 'UTC'),
          received_at    DateTime64(3, 'UTC') DEFAULT now64(3),
          started_at     DateTime64(3, 'UTC'),
          finished_at    Nullable(DateTime64(3, 'UTC')),
          duration_ms    UInt32 DEFAULT 0,
          metadata       String CODEC(ZSTD(3)),
          INDEX idx_deployment deployment_id TYPE bloom_filter(0.01) GRANULARITY 4,
          INDEX idx_version version TYPE set(1000) GRANULARITY 4
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(event_time)
        ORDER BY (tenant_id, project_id, service, started_at, deployment_id)
        TTL toDateTime(event_time) + INTERVAL 365 DAY DELETE
        SETTINGS index_granularity = 8192
      `,
    });

    this.log("deployment_events table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping deployment_events table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.deployment_events`,
    });
    this.log("deployment_events table dropped");
  }
}
