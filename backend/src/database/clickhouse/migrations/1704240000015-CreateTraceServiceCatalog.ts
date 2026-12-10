import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "../../shared/BaseClickHouseMigration";

/**
 * Org-aware trace service / operation discovery catalog.
 *
 * WHY: `GET /telemetry/traces/services` and `/operations` ran
 * `SELECT DISTINCT service_name|span_name FROM traces WHERE organization_id = X`.
 * The `traces` table is `ORDER BY (service_name, trace_id, timestamp)` with
 * `organization_id` NOT in the sort key, so the org filter cannot use the
 * primary index and must scan every granule. On a continuously-ingesting
 * cluster (tens of millions of rows) that scan exceeds the 30s ClickHouse
 * timeout → HTTP 500. A recent-time window does NOT help, because `timestamp`
 * is only the 3rd sort-key column — a time predicate without a leading
 * `service_name` still reads the whole daily partition.
 *
 * FIX (ClickHouse MV rollup standard, mirroring the existing `metrics_5m` /
 * `traces_stats` implicit-storage materialized views): maintain a tiny
 * aggregated catalog keyed by `(organization_id, service_name, span_name)`,
 * populated by a materialized view on `traces`. Discovery reads a table where
 * `organization_id` IS the leading sort-key column, so the lookup is both
 * ORG-CORRECT and sub-millisecond. Like the other rollup MVs this is
 * forward-only (no backfill) — on a live cluster every active service/operation
 * appears within seconds of the next trace insert.
 */
export class CreateTraceServiceCatalog1704240000015 extends BaseClickHouseMigration {
  name = "CreateTraceServiceCatalog1704240000015";
  moduleName = "core";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating trace_service_catalog materialized view...");

    // Implicit-storage MV (same shape as metrics_5m / traces_stats). The
    // AggregatingMergeTree collapses duplicate (org, service, span) rows on
    // merge; discovery queries only read the dimension columns and GROUP BY
    // them, so the *State() aggregates never need finalizing for discovery —
    // they are kept only so `last_seen` / `span_count` are available to future
    // callers (via maxMerge/countMerge).
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.trace_service_catalog
        ENGINE = AggregatingMergeTree()
        ORDER BY (organization_id, service_name, span_name)
        AS SELECT
          organization_id,
          service_name,
          span_name,
          maxState(timestamp) AS last_seen,
          countState() AS span_count
        FROM ${database}.traces
        GROUP BY organization_id, service_name, span_name
      `,
    });

    this.log("trace_service_catalog materialized view created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping trace_service_catalog materialized view...");
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.trace_service_catalog`,
    });
    this.log("trace_service_catalog materialized view dropped");
  }
}
