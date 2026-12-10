import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "../../../../../../../database/shared/BaseClickHouseMigration";

/**
 * Error Tracking ClickHouse Migration: error_issue_stats_1h + materialized view
 * Timestamp: 1711900000002 (Monitoring range 1711*, error-tracking sub-range 17119*)
 *
 * Hourly Issue aggregates (spec §6.2): events count, unique users, first/last
 * seen per issue/release/hour. Lives 400 days so trend charts + first-seen
 * survive after the raw error_events expire (30d TTL).
 *
 * Repo adaptations vs the spec DDL:
 * - `ON CLUSTER '{cluster}'` removed and `telemetry.` replaced with `${database}`.
 * - `ReplicatedAggregatingMergeTree` -> `AggregatingMergeTree` for single-node
 *   (matches uptime_checks_1h convention). ORDER BY, partitioning, TTL and the
 *   AggregateFunction state columns are kept verbatim, as is the MV SELECT.
 */
export class CreateErrorIssueStatsViews1711900000002 extends BaseClickHouseMigration {
  name = "CreateErrorIssueStatsViews1711900000002";
  moduleName = "monitoring-error-tracking";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating error_issue_stats_1h table + materialized view...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.error_issue_stats_1h (
          tenant_id   LowCardinality(String),
          project_id  UUID,
          issue_id    UUID,
          hour        DateTime('UTC'),
          release     LowCardinality(String),
          events      AggregateFunction(count),
          users       AggregateFunction(uniq, String),
          first_seen  AggregateFunction(min, DateTime64(3, 'UTC')),
          last_seen   AggregateFunction(max, DateTime64(3, 'UTC'))
        )
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (tenant_id, project_id, issue_id, hour, release)
        TTL hour + INTERVAL 400 DAY
      `,
    });

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.mv_error_issue_stats_1h
        TO ${database}.error_issue_stats_1h AS
        SELECT tenant_id, project_id, issue_id,
               toStartOfHour(timestamp) AS hour, release,
               countState() AS events,
               uniqState(user_id_hash) AS users,
               minState(timestamp) AS first_seen,
               maxState(timestamp) AS last_seen
        FROM ${database}.error_events
        GROUP BY tenant_id, project_id, issue_id, hour, release
      `,
    });

    this.log("error_issue_stats_1h + mv_error_issue_stats_1h created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping error_issue_stats_1h view + table...");
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.mv_error_issue_stats_1h`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.error_issue_stats_1h`,
    });
    this.log("error_issue_stats_1h dropped");
  }
}
