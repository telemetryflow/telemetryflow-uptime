import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * Rollup materialized views for network_sensor_readings.
 *
 * AggregatingMergeTree MVs MUST NOT include plain any()/label columns — only the
 * GROUP BY keys plus *State aggregates, otherwise the view is rejected. All
 * descriptive attributes (sensor_type, metric_name, unit) are therefore kept as
 * part of the sort key rather than aggregated.
 */
export class CreateNetworkSensorReadingsRollups1726000000020 extends BaseClickHouseMigration {
  name = 'CreateNetworkSensorReadingsRollups1726000000020';
  moduleName = 'monitoring-network-infrastructure';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    // ── 1-minute rollup (90d TTL) ─────────────────────────────────────────────
    this.log('Creating network_sensor_readings_1m materialized view...');
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.network_sensor_readings_1m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMMDD(minute)
        ORDER BY (organization_id, workspace_id, probe_id, device_id, sensor_id, sensor_type, metric_name, unit, minute)
        TTL toDateTime(minute) + INTERVAL 90 DAY
        AS SELECT
          toStartOfMinute(timestamp) AS minute,
          organization_id,
          workspace_id,
          probe_id,
          device_id,
          sensor_id,
          sensor_type,
          metric_name,
          unit,
          avgState(value) AS avg_value,
          maxState(value) AS max_value,
          minState(value) AS min_value
        FROM ${database}.network_sensor_readings
        GROUP BY minute, organization_id, workspace_id, probe_id, device_id, sensor_id, sensor_type, metric_name, unit
      `,
    });
    this.log('network_sensor_readings_1m created successfully');

    // ── 1-hour rollup (180d TTL) ──────────────────────────────────────────────
    this.log('Creating network_sensor_readings_1h materialized view...');
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.network_sensor_readings_1h
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (organization_id, workspace_id, probe_id, device_id, sensor_id, sensor_type, metric_name, unit, hour)
        TTL toDateTime(hour) + INTERVAL 180 DAY
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          organization_id,
          workspace_id,
          probe_id,
          device_id,
          sensor_id,
          sensor_type,
          metric_name,
          unit,
          avgState(value) AS avg_value,
          maxState(value) AS max_value,
          minState(value) AS min_value
        FROM ${database}.network_sensor_readings
        GROUP BY hour, organization_id, workspace_id, probe_id, device_id, sensor_id, sensor_type, metric_name, unit
      `,
    });
    this.log('network_sensor_readings_1h created successfully');

    // ── 1-day rollup (730d TTL) ───────────────────────────────────────────────
    this.log('Creating network_sensor_readings_1d materialized view...');
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.network_sensor_readings_1d
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(day)
        ORDER BY (organization_id, workspace_id, probe_id, device_id, sensor_id, sensor_type, metric_name, unit, day)
        TTL toDateTime(day) + INTERVAL 730 DAY
        AS SELECT
          toDate(timestamp) AS day,
          organization_id,
          workspace_id,
          probe_id,
          device_id,
          sensor_id,
          sensor_type,
          metric_name,
          unit,
          avgState(value) AS avg_value,
          maxState(value) AS max_value,
          minState(value) AS min_value
        FROM ${database}.network_sensor_readings
        GROUP BY day, organization_id, workspace_id, probe_id, device_id, sensor_id, sensor_type, metric_name, unit
      `,
    });
    this.log('network_sensor_readings_1d created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.network_sensor_readings_1d` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.network_sensor_readings_1h` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.network_sensor_readings_1m` });
    this.log('network_sensor_readings rollup views dropped');
  }
}
