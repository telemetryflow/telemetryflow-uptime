import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * Rollup materialized views for db_ot_tag_values.
 *
 * AggregatingMergeTree MVs MUST NOT include plain any()/label columns — only the
 * GROUP BY keys plus *State aggregates. Descriptive attributes (tag_name, unit)
 * are therefore part of the sort key, not aggregated.
 */
export class CreateOtTagValuesRollups1728000000060 extends BaseClickHouseMigration {
  name = 'CreateOtTagValuesRollups1728000000060';
  moduleName = 'monitoring-ot';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    // ── 1-minute rollup (90d TTL) ─────────────────────────────────────────────
    this.log('Creating db_ot_tag_values_1m materialized view...');
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.db_ot_tag_values_1m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(minute)
        ORDER BY (organization_id, workspace_id, device_id, tag_id, tag_name, unit, minute)
        TTL toDateTime(minute) + INTERVAL 90 DAY
        AS SELECT
          toStartOfMinute(timestamp) AS minute,
          organization_id,
          workspace_id,
          device_id,
          tag_id,
          tag_name,
          unit,
          avgState(value) AS avg_value,
          maxState(value) AS max_value,
          minState(value) AS min_value
        FROM ${database}.db_ot_tag_values
        GROUP BY minute, organization_id, workspace_id, device_id, tag_id, tag_name, unit
      `,
    });
    this.log('db_ot_tag_values_1m created successfully');

    // ── 1-hour rollup (180d TTL) ──────────────────────────────────────────────
    this.log('Creating db_ot_tag_values_1h materialized view...');
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.db_ot_tag_values_1h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (organization_id, workspace_id, device_id, tag_id, tag_name, unit, hour)
        TTL toDateTime(hour) + INTERVAL 180 DAY
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          organization_id,
          workspace_id,
          device_id,
          tag_id,
          tag_name,
          unit,
          avgState(value) AS avg_value,
          maxState(value) AS max_value,
          minState(value) AS min_value
        FROM ${database}.db_ot_tag_values
        GROUP BY hour, organization_id, workspace_id, device_id, tag_id, tag_name, unit
      `,
    });
    this.log('db_ot_tag_values_1h created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.db_ot_tag_values_1h` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.db_ot_tag_values_1m` });
    this.log('db_ot_tag_values rollup views dropped');
  }
}
