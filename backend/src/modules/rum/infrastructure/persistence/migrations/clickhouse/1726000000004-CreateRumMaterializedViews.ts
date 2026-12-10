/**
 * RUM Migration (ClickHouse): Create RUM materialized views (rollups)
 * Timestamp: 1726000000004 (RUM module range 1726*)
 *
 * - rum_views_hourly_mv   : hourly Core Web Vitals distribution per (org, app, url_path)
 *                           using AggregatingMergeTree quantile states (p75 read via
 *                           quantileMerge(0.75)(...) at query time).
 * - rum_errors_daily_mv   : daily error occurrence counts per (org, app, fingerprint, type)
 *                           via SummingMergeTree.
 * - rum_resources_p95_mv  : resource latency p95 state per (org, app, url_host)
 *                           using AggregatingMergeTree quantile state.
 *
 * Note: quantile*State() valid quantile-state expressions (same pattern as
 * llm_usage_hourly_mv). Read side must use the matching quantileMerge(q)(col) combinator.
 */

import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '../../../../../../database/shared/BaseClickHouseMigration';

export class CreateRumMaterializedViews1726000000004 extends BaseClickHouseMigration {
  name = 'CreateRumMaterializedViews1726000000004';
  moduleName = 'rum';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating RUM materialized views...');

    // =========================================================================
    // rum_views_hourly_mv — Core Web Vitals p75 rollup (hourly)
    // =========================================================================
    if (!(await this.viewExists(client, database, 'rum_views_hourly_mv'))) {
      await client.command({
        query: `
          CREATE MATERIALIZED VIEW ${database}.rum_views_hourly_mv
          ENGINE = AggregatingMergeTree()
          PARTITION BY toYYYYMM(hour)
          ORDER BY (organization_id, app_id, url_path, hour)
          TTL hour + INTERVAL 90 DAY
          AS SELECT
            toStartOfHour(timestamp) AS hour,
            organization_id,
            app_id,
            url_path,
            countState() AS view_count,
            quantileState(0.75)(lcp_ms) AS lcp_p75,
            quantileState(0.75)(inp_ms) AS inp_p75,
            quantileState(0.75)(cls)    AS cls_p75,
            quantileState(0.75)(fcp_ms) AS fcp_p75,
            quantileState(0.75)(ttfb_ms) AS ttfb_p75,
            quantileState(0.75)(load_ms) AS load_p75,
            sumState(toUInt64(interaction_count)) AS interaction_sum
          FROM ${database}.rum_views
          GROUP BY hour, organization_id, app_id, url_path
        `,
      });
      this.log('Created materialized view: rum_views_hourly_mv');
    }

    // =========================================================================
    // rum_errors_daily_mv — daily error counts per fingerprint
    // =========================================================================
    if (!(await this.viewExists(client, database, 'rum_errors_daily_mv'))) {
      await client.command({
        query: `
          CREATE MATERIALIZED VIEW ${database}.rum_errors_daily_mv
          ENGINE = SummingMergeTree()
          PARTITION BY toYYYYMM(date)
          ORDER BY (organization_id, app_id, fingerprint, type, date)
          TTL date + INTERVAL 90 DAY
          AS SELECT
            toDate(timestamp) AS date,
            organization_id,
            app_id,
            fingerprint,
            type,
            sum(count) AS error_count,
            uniq(session_id) AS affected_sessions
          FROM ${database}.rum_errors
          GROUP BY date, organization_id, app_id, fingerprint, type
        `,
      });
      this.log('Created materialized view: rum_errors_daily_mv');
    }

    // =========================================================================
    // rum_resources_p95_mv — resource latency p95 per host (hourly)
    // =========================================================================
    if (!(await this.viewExists(client, database, 'rum_resources_p95_mv'))) {
      await client.command({
        query: `
          CREATE MATERIALIZED VIEW ${database}.rum_resources_p95_mv
          ENGINE = AggregatingMergeTree()
          PARTITION BY toYYYYMM(hour)
          ORDER BY (organization_id, app_id, url_host, hour)
          TTL hour + INTERVAL 90 DAY
          AS SELECT
            toStartOfHour(timestamp) AS hour,
            organization_id,
            app_id,
            url_host,
            countState() AS request_count,
            quantileState(0.95)(duration_ms) AS duration_p95,
            avgState(duration_ms) AS duration_avg
          FROM ${database}.rum_resources
          GROUP BY hour, organization_id, app_id, url_host
        `,
      });
      this.log('Created materialized view: rum_resources_p95_mv');
    }

    this.log('RUM materialized views created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Dropping RUM materialized views...');
    await this.dropViewIfExists(client, database, 'rum_resources_p95_mv');
    await this.dropViewIfExists(client, database, 'rum_errors_daily_mv');
    await this.dropViewIfExists(client, database, 'rum_views_hourly_mv');
    this.log('RUM materialized views dropped');
  }
}
