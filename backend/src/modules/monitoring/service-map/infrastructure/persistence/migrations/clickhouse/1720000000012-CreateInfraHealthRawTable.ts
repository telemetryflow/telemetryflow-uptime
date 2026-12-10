import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "../../../../../../../database/shared/BaseClickHouseMigration";

/**
 * Service Map — Infra Health Time-Series Table + Interval Materialized Views
 *
 * Raw probe events (every ~30s) from InfraHealthProbeService are inserted here.
 * MVs mirror the same intervals as service_map_metrics: 5m, 15m, 1h, 6h, 1d.
 *
 * Columns:
 *   service_key  — 'postgres' | 'clickhouse' | 'redis-cache' | 'redis-bullmq' | 'nats'
 *   service_type — 'database' | 'cache' | 'queue'
 *   is_healthy   — UInt8 (1 = healthy, 0 = unhealthy)
 *   latency_ms   — probe round-trip latency (null if unreachable)
 *   timestamp    — when the probe ran
 */
export class CreateInfraHealthRawTable1720000000012 extends BaseClickHouseMigration {
  name = "CreateInfraHealthRawTable1720000000012";
  moduleName = "monitoring-service-map";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating service_map_infra_health_raw table and interval MVs...");

    // ── Base table ────────────────────────────────────────────────────────
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.service_map_infra_health_raw (
          service_key   LowCardinality(String),
          service_name  String,
          service_type  LowCardinality(String),
          status        LowCardinality(String),
          is_healthy    UInt8,
          latency_ms    Nullable(Float32),
          error_message Nullable(String),
          timestamp     DateTime64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (service_key, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // ── 5-minute MV ───────────────────────────────────────────────────────
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.service_map_infra_health_5m
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(five_minutes)
        ORDER BY (service_key, service_name, service_type, five_minutes)
        AS SELECT
          service_key,
          service_name,
          service_type,
          toStartOfFiveMinutes(timestamp)  AS five_minutes,
          sum(is_healthy)                  AS healthy_probes,
          count()                          AS total_probes,
          avg(latency_ms)                  AS avg_latency_ms,
          min(latency_ms)                  AS min_latency_ms,
          max(latency_ms)                  AS max_latency_ms
        FROM ${database}.service_map_infra_health_raw
        GROUP BY service_key, service_name, service_type, five_minutes
      `,
    });

    // ── 15-minute MV ──────────────────────────────────────────────────────
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.service_map_infra_health_15m
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(fifteen_minutes)
        ORDER BY (service_key, service_name, service_type, fifteen_minutes)
        AS SELECT
          service_key,
          service_name,
          service_type,
          toStartOfFifteenMinutes(timestamp) AS fifteen_minutes,
          sum(is_healthy)                    AS healthy_probes,
          count()                            AS total_probes,
          avg(latency_ms)                    AS avg_latency_ms,
          min(latency_ms)                    AS min_latency_ms,
          max(latency_ms)                    AS max_latency_ms
        FROM ${database}.service_map_infra_health_raw
        GROUP BY service_key, service_name, service_type, fifteen_minutes
      `,
    });

    // ── 1-hour MV ─────────────────────────────────────────────────────────
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.service_map_infra_health_1h
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (service_key, service_name, service_type, hour)
        AS SELECT
          service_key,
          service_name,
          service_type,
          toStartOfHour(timestamp) AS hour,
          sum(is_healthy)          AS healthy_probes,
          count()                  AS total_probes,
          avg(latency_ms)          AS avg_latency_ms,
          min(latency_ms)          AS min_latency_ms,
          max(latency_ms)          AS max_latency_ms
        FROM ${database}.service_map_infra_health_raw
        GROUP BY service_key, service_name, service_type, hour
      `,
    });

    // ── 6-hour MV ─────────────────────────────────────────────────────────
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.service_map_infra_health_6h
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(six_hours)
        ORDER BY (service_key, service_name, service_type, six_hours)
        AS SELECT
          service_key,
          service_name,
          service_type,
          toStartOfInterval(timestamp, INTERVAL 6 HOUR) AS six_hours,
          sum(is_healthy)                               AS healthy_probes,
          count()                                       AS total_probes,
          avg(latency_ms)                               AS avg_latency_ms,
          min(latency_ms)                               AS min_latency_ms,
          max(latency_ms)                               AS max_latency_ms
        FROM ${database}.service_map_infra_health_raw
        GROUP BY service_key, service_name, service_type, six_hours
      `,
    });

    // ── 1-day MV ──────────────────────────────────────────────────────────
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.service_map_infra_health_1d
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(day)
        ORDER BY (service_key, service_name, service_type, day)
        AS SELECT
          service_key,
          service_name,
          service_type,
          toDate(timestamp)   AS day,
          sum(is_healthy)     AS healthy_probes,
          count()             AS total_probes,
          avg(latency_ms)     AS avg_latency_ms,
          min(latency_ms)     AS min_latency_ms,
          max(latency_ms)     AS max_latency_ms
        FROM ${database}.service_map_infra_health_raw
        GROUP BY service_key, service_name, service_type, day
      `,
    });

    this.log("service_map_infra_health_raw and 5 interval MVs created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping service_map_infra_health tables and views...");
    for (const v of ["_1d", "_6h", "_1h", "_15m", "_5m"]) {
      await client.command({
        query: `DROP VIEW IF EXISTS ${database}.service_map_infra_health${v}`,
      });
    }
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.service_map_infra_health_raw`,
    });
    this.log("service_map_infra_health tables and views dropped");
  }
}
