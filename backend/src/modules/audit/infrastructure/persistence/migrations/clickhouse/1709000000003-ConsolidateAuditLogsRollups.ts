import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "../../../../../../database/shared/BaseClickHouseMigration";

/**
 * Consolidate Audit Logs Rollups
 *
 * Every insert into `audit_logs` previously cascaded into 7 materialized views,
 * making each single-row write expensive (part churn + fan-out). Five of those
 * MVs are fully derivable from the finest-grain `audit_logs_5m` rollup and are
 * therefore redundant:
 *
 *   - audit_logs_15m / _1h / _6h  → re-bucket 5m on read: toStartOfHour(five_minutes), sum(count)
 *   - audit_logs_stats            → toDate(five_minutes), event_type, result, sum(count)
 *   - audit_logs_org_activity     → toDate(five_minutes), organization_id, event_type, result, sum(count)
 *
 * We keep exactly two MVs:
 *   - audit_logs_5m            — single time/org/tenant/type/result rollup (serves all of the above)
 *   - audit_logs_user_activity — the only rollup carrying `user_id` (not derivable from 5m)
 *
 * This cuts the per-insert MV cascade from 7 → 2 (~71% less write amplification).
 * Read paths (resolve-rollup-table registry, ContextCollector, AuditService
 * count/statistics) are updated to re-aggregate from audit_logs_5m.
 *
 * NOTE: dropping these MVs discards their pre-aggregated history, but the raw
 * `audit_logs` table (90d TTL) retains every event, and count/statistics fall
 * back to the raw table when a rollup is empty — so no queryable data is lost.
 */
export class ConsolidateAuditLogsRollups1709000000003 extends BaseClickHouseMigration {
  name = "ConsolidateAuditLogsRollups1709000000003";
  moduleName = "audit";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Consolidating audit_logs rollups (7 MVs → 2)...");

    // All five are derivable from audit_logs_5m at read time.
    await this.dropViewIfExists(client, database, "audit_logs_15m");
    await this.dropViewIfExists(client, database, "audit_logs_1h");
    await this.dropViewIfExists(client, database, "audit_logs_6h");
    await this.dropViewIfExists(client, database, "audit_logs_stats");
    await this.dropViewIfExists(client, database, "audit_logs_org_activity");

    this.log(
      "Dropped audit_logs_15m, _1h, _6h, _stats, _org_activity — kept _5m + _user_activity",
    );
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Recreating consolidated audit_logs rollups...");

    // 15-minute rollup
    if (!(await this.viewExists(client, database, "audit_logs_15m"))) {
      await client.command({
        query: `
          CREATE MATERIALIZED VIEW ${database}.audit_logs_15m
          ENGINE = SummingMergeTree()
          PARTITION BY toYYYYMM(fifteen_minutes)
          ORDER BY (fifteen_minutes, event_type, result, tenant_id, organization_id)
          AS SELECT
            toStartOfFifteenMinutes(timestamp) AS fifteen_minutes,
            event_type,
            result,
            organization_id,
            tenant_id,
            count() AS count
          FROM ${database}.audit_logs
          GROUP BY fifteen_minutes, event_type, result, organization_id, tenant_id
        `,
      });
    }

    // 1-hour rollup
    if (!(await this.viewExists(client, database, "audit_logs_1h"))) {
      await client.command({
        query: `
          CREATE MATERIALIZED VIEW ${database}.audit_logs_1h
          ENGINE = SummingMergeTree()
          PARTITION BY toYYYYMM(hour)
          ORDER BY (hour, event_type, result, tenant_id, organization_id)
          AS SELECT
            toStartOfHour(timestamp) AS hour,
            event_type,
            result,
            organization_id,
            tenant_id,
            count() AS count
          FROM ${database}.audit_logs
          GROUP BY hour, event_type, result, organization_id, tenant_id
        `,
      });
    }

    // 6-hour rollup
    if (!(await this.viewExists(client, database, "audit_logs_6h"))) {
      await client.command({
        query: `
          CREATE MATERIALIZED VIEW ${database}.audit_logs_6h
          ENGINE = SummingMergeTree()
          PARTITION BY toYYYYMM(six_hours)
          ORDER BY (six_hours, event_type, result, tenant_id, organization_id)
          AS SELECT
            toStartOfInterval(timestamp, INTERVAL 6 HOUR) AS six_hours,
            event_type,
            result,
            organization_id,
            tenant_id,
            count() AS count
          FROM ${database}.audit_logs
          GROUP BY six_hours, event_type, result, organization_id, tenant_id
        `,
      });
    }

    // Daily stats
    if (!(await this.viewExists(client, database, "audit_logs_stats"))) {
      await client.command({
        query: `
          CREATE MATERIALIZED VIEW ${database}.audit_logs_stats
          ENGINE = SummingMergeTree()
          PARTITION BY toYYYYMM(date)
          ORDER BY (date, event_type, result)
          AS SELECT
            toDate(timestamp) AS date,
            event_type,
            result,
            count() AS count
          FROM ${database}.audit_logs
          GROUP BY date, event_type, result
        `,
      });
    }

    // Daily per-organization activity
    if (!(await this.viewExists(client, database, "audit_logs_org_activity"))) {
      await client.command({
        query: `
          CREATE MATERIALIZED VIEW ${database}.audit_logs_org_activity
          ENGINE = SummingMergeTree()
          PARTITION BY toYYYYMM(date)
          ORDER BY (date, organization_id, result, event_type)
          AS SELECT
            toDate(timestamp) AS date,
            organization_id,
            event_type,
            result,
            count() AS count
          FROM ${database}.audit_logs
          WHERE organization_id != ''
          GROUP BY date, organization_id, event_type, result
        `,
      });
    }

    this.log("Recreated audit_logs_15m, _1h, _6h, _stats, _org_activity");
  }
}
