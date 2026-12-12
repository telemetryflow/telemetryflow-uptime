import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "../../../../../../../database/shared/BaseClickHouseMigration";

/**
 * Uptime Checks ClickHouse Migration — Add error_code column
 *
 * Adds a stable machine-readable error/outcome code to the uptime_checks
 * time-series table (e.g. ECONNREFUSED, ETIMEDOUT, ENOTFOUND, HTTP_500,
 * SSL_EXPIRED, SSL_EXPIRING, ERR_INVALID_URL). Complements the free-text
 * error_message column so analytics / the AI assistant can group failures by
 * cause. The hourly/daily materialized views aggregate explicit columns and do
 * not reference error_code, so no view change is required.
 */
export class AddErrorCodeToUptimeChecks1719000000015 extends BaseClickHouseMigration {
  name = "AddErrorCodeToUptimeChecks1719000000015";
  moduleName = "monitoring-uptime";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Adding error_code column to uptime_checks...");

    await client.command({
      query: `
        ALTER TABLE ${database}.uptime_checks
        ADD COLUMN IF NOT EXISTS error_code String DEFAULT '' AFTER error_message
      `,
    });

    try {
      await client.command({
        query: `ALTER TABLE ${database}.uptime_checks ADD INDEX IF NOT EXISTS idx_error_code error_code TYPE set(64) GRANULARITY 1`,
      });
    } catch {
      // Index might already exist
    }

    this.log("error_code column added to uptime_checks");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping error_code column from uptime_checks...");

    await client.command({
      query: `ALTER TABLE ${database}.uptime_checks DROP COLUMN IF EXISTS error_code`,
    });

    this.log("error_code column dropped from uptime_checks");
  }
}
