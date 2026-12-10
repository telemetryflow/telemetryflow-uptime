import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "../../../../../../../database/shared/BaseClickHouseMigration";

/**
 * Error Tracking ClickHouse Migration: error_events
 * Timestamp: 1711900000001 (Monitoring range 1711*, error-tracking sub-range 17119*)
 *
 * High-volume, append-only exception occurrences (spec §6.1). One row per
 * Error Event: type, message, parsed stack frames, trace/user/host/release
 * context and tags.
 *
 * Repo adaptations vs the spec DDL:
 * - `ON CLUSTER '{cluster}'` removed — this repo runs single-node ClickHouse and
 *   qualifies tables with the configured `${database}` (see backend/CLAUDE.md),
 *   never a hardcoded `telemetry.` database.
 * - `ReplicatedMergeTree` -> `MergeTree` to match the repo's single-node engine
 *   convention (uptime/vm/k8s tables all use the non-Replicated variants). ORDER
 *   BY, partitioning, TTL, skip-indexes and `now64(3)` defaults are kept verbatim.
 */
export class CreateErrorEventsTable1711900000001 extends BaseClickHouseMigration {
  name = "CreateErrorEventsTable1711900000001";
  moduleName = "monitoring-error-tracking";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating error_events table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.error_events (
          tenant_id          LowCardinality(String),
          workspace_id       LowCardinality(String),
          project_id         UUID,
          issue_id           UUID,
          event_id           UUID,
          fingerprint        FixedString(40),
          fingerprint_version UInt8,
          timestamp          DateTime64(3, 'UTC'),
          received_at        DateTime64(3, 'UTC') DEFAULT now64(3),
          source             Enum8('otlp' = 1, 'sentry_envelope' = 2, 'sentry_sync' = 3),
          level              Enum8('debug' = 1, 'info' = 2, 'warning' = 3, 'error' = 4, 'fatal' = 5),
          service            LowCardinality(String),
          environment        LowCardinality(String),
          release            LowCardinality(String),
          commit_sha         String,
          exception_type     LowCardinality(String),
          exception_message  String CODEC(ZSTD(3)),
          handled            Bool,
          frames             Nested(
            module String, function String, filename String,
            lineno UInt32, colno UInt32, in_app Bool),
          stacktrace_raw     String CODEC(ZSTD(6)),
          exception_chain    String CODEC(ZSTD(6)),
          symbolicated       Bool,
          trace_id           FixedString(32),
          span_id            FixedString(16),
          transaction        LowCardinality(String),
          user_id_hash       String,
          host               LowCardinality(String),
          k8s_namespace      LowCardinality(String),
          k8s_pod            String,
          sdk_name           LowCardinality(String),
          tags               Map(LowCardinality(String), String),
          breadcrumbs        String CODEC(ZSTD(6)),
          INDEX idx_trace trace_id TYPE bloom_filter(0.01) GRANULARITY 4,
          INDEX idx_type exception_type TYPE set(1000) GRANULARITY 4,
          INDEX idx_msg exception_message TYPE tokenbf_v1(32768, 3, 0) GRANULARITY 4
        )
        ENGINE = MergeTree()
        PARTITION BY (toYYYYMMDD(timestamp))
        ORDER BY (tenant_id, project_id, issue_id, timestamp, event_id)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY DELETE
        SETTINGS index_granularity = 8192
      `,
    });

    this.log("error_events table created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping error_events table...");
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.error_events`,
    });
    this.log("error_events table dropped");
  }
}
