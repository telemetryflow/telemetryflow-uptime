import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '../../../../../../../database/shared/BaseClickHouseMigration';

/**
 * Network Map ClickHouse Tables + Base Views
 *
 * TypeScript conversion of 001_create_network_map_traffic.sql and
 * 002_create_connection_metrics_views.sql.
 * Creates base tables and existing 1h/1d materialized views.
 */
export class CreateNetworkMapTables1721500000010 extends BaseClickHouseMigration {
  name = 'CreateNetworkMapTables1721500000010';
  moduleName = 'monitoring-network-map';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating network_map tables and base views...');

    // =========================================================================
    // Base Table: network_map_traffic
    // =========================================================================
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.network_map_traffic (
          id UUID DEFAULT generateUUIDv4(),
          node_id UUID,
          node_name String,
          node_type LowCardinality(String),
          cpu_usage Nullable(Float32),
          memory_usage Nullable(Float32),
          disk_usage Nullable(Float32),
          network_in Nullable(Float64),
          network_out Nullable(Float64),
          active_connections Nullable(UInt32),
          request_rate Nullable(Float32),
          error_rate Nullable(Float32),
          timestamp DateTime64(3),
          organization_id UUID,
          workspace_id Nullable(UUID),
          cluster Nullable(String),
          namespace Nullable(String),
          metadata String DEFAULT '{}',
          created_at DateTime64(3) DEFAULT now64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, node_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Traffic — hourly aggregation
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.network_map_traffic_1h
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (organization_id, node_id, node_name, node_type, hour)
        AS SELECT
          organization_id,
          node_id,
          node_name,
          node_type,
          toStartOfHour(timestamp) AS hour,
          avg(cpu_usage) AS avg_cpu_usage,
          avg(memory_usage) AS avg_memory_usage,
          avg(disk_usage) AS avg_disk_usage,
          avg(network_in) AS avg_network_in,
          avg(network_out) AS avg_network_out,
          avg(active_connections) AS avg_active_connections,
          avg(request_rate) AS avg_request_rate,
          avg(error_rate) AS avg_error_rate,
          max(cpu_usage) AS max_cpu_usage,
          max(memory_usage) AS max_memory_usage,
          max(network_in) AS max_network_in,
          max(network_out) AS max_network_out,
          count() AS sample_count
        FROM ${database}.network_map_traffic
        GROUP BY organization_id, node_id, node_name, node_type, hour
      `,
    });

    // Traffic — daily aggregation
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.network_map_traffic_1d
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(day)
        ORDER BY (organization_id, node_id, node_name, node_type, day)
        AS SELECT
          organization_id,
          node_id,
          node_name,
          node_type,
          toDate(timestamp) AS day,
          avg(cpu_usage) AS avg_cpu_usage,
          avg(memory_usage) AS avg_memory_usage,
          avg(disk_usage) AS avg_disk_usage,
          avg(network_in) AS avg_network_in,
          avg(network_out) AS avg_network_out,
          avg(active_connections) AS avg_active_connections,
          avg(request_rate) AS avg_request_rate,
          avg(error_rate) AS avg_error_rate,
          max(cpu_usage) AS max_cpu_usage,
          max(memory_usage) AS max_memory_usage,
          max(network_in) AS max_network_in,
          max(network_out) AS max_network_out,
          count() AS sample_count
        FROM ${database}.network_map_traffic
        GROUP BY organization_id, node_id, node_name, node_type, day
      `,
    });

    // =========================================================================
    // Base Table: network_map_connection_metrics
    // =========================================================================
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.network_map_connection_metrics (
          id UUID DEFAULT generateUUIDv4(),
          connection_id UUID,
          source_node_id UUID,
          target_node_id UUID,
          connection_type LowCardinality(String),
          bandwidth Float64,
          latency Float32,
          packet_loss Float32,
          bytes_sent Float64,
          bytes_received Float64,
          packets_sent UInt64,
          packets_received UInt64,
          timestamp DateTime64(3),
          organization_id UUID,
          created_at DateTime64(3) DEFAULT now64(3)
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, connection_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 90 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    // Connection — hourly aggregation
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.network_map_connection_metrics_1h
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (organization_id, connection_id, source_node_id, target_node_id, connection_type, hour)
        AS SELECT
          organization_id,
          connection_id,
          source_node_id,
          target_node_id,
          connection_type,
          toStartOfHour(timestamp) AS hour,
          avg(bandwidth) AS avg_bandwidth,
          avg(latency) AS avg_latency,
          avg(packet_loss) AS avg_packet_loss,
          sum(bytes_sent) AS total_bytes_sent,
          sum(bytes_received) AS total_bytes_received,
          sum(packets_sent) AS total_packets_sent,
          sum(packets_received) AS total_packets_received,
          max(latency) AS max_latency,
          max(packet_loss) AS max_packet_loss,
          count() AS sample_count
        FROM ${database}.network_map_connection_metrics
        GROUP BY organization_id, connection_id, source_node_id, target_node_id, connection_type, hour
      `,
    });

    // Connection — daily aggregation
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.network_map_connection_metrics_1d
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(day)
        ORDER BY (organization_id, connection_id, source_node_id, target_node_id, connection_type, day)
        AS SELECT
          organization_id,
          connection_id,
          source_node_id,
          target_node_id,
          connection_type,
          toDate(timestamp) AS day,
          avg(bandwidth) AS avg_bandwidth,
          avg(latency) AS avg_latency,
          avg(packet_loss) AS avg_packet_loss,
          sum(bytes_sent) AS total_bytes_sent,
          sum(bytes_received) AS total_bytes_received,
          sum(packets_sent) AS total_packets_sent,
          sum(packets_received) AS total_packets_received,
          max(latency) AS max_latency,
          max(packet_loss) AS max_packet_loss,
          count() AS sample_count
        FROM ${database}.network_map_connection_metrics
        GROUP BY organization_id, connection_id, source_node_id, target_node_id, connection_type, day
      `,
    });

    this.log('Network map tables and base views created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Dropping network_map tables and views...');
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.network_map_connection_metrics_1d` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.network_map_connection_metrics_1h` });
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.network_map_connection_metrics` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.network_map_traffic_1d` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.network_map_traffic_1h` });
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.network_map_traffic` });
    this.log('Network map tables and views dropped');
  }
}
