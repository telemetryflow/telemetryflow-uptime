import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "../../../../../../../database/shared/BaseClickHouseMigration";

/**
 * Network Monitoring (NWM) ClickHouse Migration: SNMP interface metrics.
 *
 * Creates:
 * - db_network_interface_metrics: per-interface counters (in/out octets, errors,
 *   discards) + computed utilization %, sourced from the real SNMP collector
 *   (IF-MIB). Raw MergeTree, 30-day TTL.
 * - db_network_interface_metrics_1m: 1-minute rollup MV (sum octets, avg/max
 *   utilization) for fast topology-edge weighting + interface charts.
 *
 * Real ingestion only — no mock fallback. Table stays empty until the SNMP
 * collector registers a device and pushes interface counters.
 */
export class CreateNetworkInterfaceMetrics1721500000014 extends BaseClickHouseMigration {
  name = "CreateNetworkInterfaceMetrics1721500000014";
  moduleName = "monitoring-network-map";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating db_network_interface_metrics table...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_network_interface_metrics (
          timestamp          DateTime64(3) NOT NULL,
          organization_id    UUID NOT NULL,
          workspace_id       Nullable(UUID),
          device_id          UUID NOT NULL,
          device_name        LowCardinality(String) DEFAULT '',
          if_index           UInt32,
          if_name            String DEFAULT '',
          if_speed_bps       UInt64 DEFAULT 0,
          in_octets          UInt64 DEFAULT 0,
          out_octets         UInt64 DEFAULT 0,
          in_errors          UInt64 DEFAULT 0,
          out_errors         UInt64 DEFAULT 0,
          in_discards        UInt64 DEFAULT 0,
          out_discards       UInt64 DEFAULT 0,
          in_utilization_pct Float32 DEFAULT 0,
          out_utilization_pct Float32 DEFAULT 0,
          oper_status        LowCardinality(String) DEFAULT 'unknown',
          source             LowCardinality(String) DEFAULT 'snmp',
          created_at         DateTime64(3) DEFAULT now64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, device_id, if_index, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    this.log("Creating db_network_interface_metrics_1m materialized view...");

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.db_network_interface_metrics_1m
        ENGINE = AggregatingMergeTree()
        PARTITION BY toYYYYMM(minute)
        ORDER BY (organization_id, device_id, if_index, minute)
        AS SELECT
          organization_id,
          device_id,
          if_index,
          toStartOfMinute(timestamp)           AS minute,
          sumState(in_octets)                  AS in_octets_sum,
          sumState(out_octets)                 AS out_octets_sum,
          sumState(in_errors)                  AS in_errors_sum,
          sumState(out_errors)                 AS out_errors_sum,
          avgState(in_utilization_pct)         AS in_util_avg,
          avgState(out_utilization_pct)        AS out_util_avg,
          maxState(in_utilization_pct)         AS in_util_max,
          maxState(out_utilization_pct)        AS out_util_max
        FROM ${database}.db_network_interface_metrics
        GROUP BY organization_id, device_id, if_index, minute
      `,
    });

    this.log("Created db_network_interface_metrics (+ _1m rollup MV)");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping db_network_interface_metrics (+ _1m)...");
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.db_network_interface_metrics_1m`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_network_interface_metrics`,
    });
  }
}
