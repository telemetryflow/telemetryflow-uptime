import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "../../../../../../../database/shared/BaseClickHouseMigration";

/**
 * Network Map ClickHouse Migration: Flows + DNS Tables
 *
 * Creates:
 * - network_map_flows: per client-server pair flow analytics (bytes, packets, retransmits, rtt)
 * - network_map_flows_hourly: 1h rollup materialized view
 * - network_map_flows_daily: 1d rollup materialized view
 * - network_map_dns_queries: observed DNS query events
 * - network_map_dns_queries_hourly: 1h error-rate aggregation view
 *
 * All data sourced from real ingestion (collector eBPF / OTEL span network attributes).
 * No mock fallback — reads live ClickHouse data.
 */
export class CreateNetworkMapFlowsAndDns1721500000012 extends BaseClickHouseMigration {
  name = "CreateNetworkMapFlowsAndDns1721500000012";
  moduleName = "monitoring-network-map";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating network_map_flows table...");

    // =========================================================================
    // 1. network_map_flows — raw per-flow telemetry (connection-level analytics)
    // =========================================================================
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.network_map_flows (
          id                 UUID DEFAULT generateUUIDv4(),
          client_node_id     Nullable(UUID),
          client_ip          String,
          client_service     String,
          client_port        UInt16,
          server_node_id     Nullable(UUID),
          server_ip          String,
          server_service     String,
          server_port        UInt16,
          protocol           LowCardinality(String),
          bytes_sent         UInt64,
          bytes_received     UInt64,
          packets_sent       UInt64,
          packets_received   UInt64,
          retransmits        UInt32,
          rtt_ms             Float32,
          is_external        UInt8 DEFAULT 0,
          country_code       LowCardinality(String) DEFAULT '',
          cloud_provider     LowCardinality(String) DEFAULT '',
          asn                String DEFAULT '',
          source             LowCardinality(String) DEFAULT 'collector',
          timestamp          DateTime64(3) NOT NULL,
          organization_id    UUID NOT NULL,
          workspace_id       Nullable(UUID),
          created_at         DateTime64(3) DEFAULT now64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, client_service, server_service, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    this.log("Creating network_map_flows_hourly materialized view...");

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.network_map_flows_hourly
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (organization_id, client_service, server_service, server_port, protocol, client_ip, server_ip, is_external, country_code, cloud_provider, hour)
        AS SELECT
          organization_id,
          client_service,
          client_ip,
          server_service,
          server_ip,
          server_port,
          protocol,
          is_external,
          country_code,
          cloud_provider,
          toStartOfHour(timestamp)   AS hour,
          sum(bytes_sent)            AS total_bytes_sent,
          sum(bytes_received)        AS total_bytes_received,
          sum(packets_sent)          AS total_packets_sent,
          sum(packets_received)      AS total_packets_received,
          sum(retransmits)           AS total_retransmits,
          avg(rtt_ms)                AS avg_rtt_ms,
          max(rtt_ms)                AS max_rtt_ms,
          count()                    AS connection_count
        FROM ${database}.network_map_flows
        GROUP BY
          organization_id, client_service, client_ip, server_service,
          server_ip, server_port, protocol, is_external, country_code, cloud_provider, hour
      `,
    });

    this.log("Creating network_map_flows_daily materialized view...");

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.network_map_flows_daily
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(day)
        ORDER BY (organization_id, client_service, server_service, server_port, protocol, is_external, country_code, cloud_provider, day)
        AS SELECT
          organization_id,
          client_service,
          server_service,
          server_port,
          protocol,
          is_external,
          country_code,
          cloud_provider,
          toDate(timestamp)          AS day,
          sum(bytes_sent)            AS total_bytes_sent,
          sum(bytes_received)        AS total_bytes_received,
          sum(packets_sent)          AS total_packets_sent,
          sum(packets_received)      AS total_packets_received,
          sum(retransmits)           AS total_retransmits,
          avg(rtt_ms)                AS avg_rtt_ms,
          max(rtt_ms)                AS max_rtt_ms,
          count()                    AS connection_count
        FROM ${database}.network_map_flows
        GROUP BY
          organization_id, client_service, server_service, server_port,
          protocol, is_external, country_code, cloud_provider, day
      `,
    });

    this.log("Creating network_map_dns_queries table...");

    // =========================================================================
    // 2. network_map_dns_queries — observed DNS resolution events
    // =========================================================================
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.network_map_dns_queries (
          id               UUID DEFAULT generateUUIDv4(),
          client_node_id   Nullable(UUID),
          client_ip        String,
          client_service   String,
          client_port      UInt16 DEFAULT 0,
          dns_server_ip    String,
          dns_server_name  String,
          query            String,
          query_type       LowCardinality(String),
          response_code    LowCardinality(String),
          answers          UInt8 DEFAULT 0,
          latency_ms       Float32,
          is_error         UInt8 DEFAULT 0,
          source           LowCardinality(String) DEFAULT 'collector',
          timestamp        DateTime64(3) NOT NULL,
          organization_id  UUID NOT NULL,
          workspace_id     Nullable(UUID),
          created_at       DateTime64(3) DEFAULT now64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, timestamp, client_service)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    this.log("Creating network_map_dns_queries_hourly materialized view...");

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.network_map_dns_queries_hourly
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (organization_id, query_type, response_code, client_service, dns_server_ip, hour)
        AS SELECT
          organization_id,
          client_service,
          dns_server_ip,
          query_type,
          response_code,
          toStartOfHour(timestamp) AS hour,
          count()                  AS total_queries,
          sum(is_error)            AS error_count,
          avg(latency_ms)          AS avg_latency_ms,
          max(latency_ms)          AS max_latency_ms
        FROM ${database}.network_map_dns_queries
        GROUP BY
          organization_id, client_service, dns_server_ip, query_type, response_code, hour
      `,
    });

    this.log("Network map flows and DNS tables created");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping network map flows and DNS tables...");
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.network_map_dns_queries_hourly`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.network_map_dns_queries`,
    });
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.network_map_flows_daily`,
    });
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.network_map_flows_hourly`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.network_map_flows`,
    });
    this.log("Network map flows and DNS tables dropped");
  }
}
