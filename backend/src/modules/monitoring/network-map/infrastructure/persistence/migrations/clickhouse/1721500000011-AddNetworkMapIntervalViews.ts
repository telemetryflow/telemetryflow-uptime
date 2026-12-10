import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '../../../../../../../database/shared/BaseClickHouseMigration';

/**
 * Network Map Interval Views
 *
 * Adds 5m, 15m, and 6h materialized views for both traffic and
 * connection metrics tables.
 */
export class AddNetworkMapIntervalViews1721500000011 extends BaseClickHouseMigration {
  name = 'AddNetworkMapIntervalViews1721500000011';
  moduleName = 'monitoring-network-map';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating network_map 5m, 15m, 6h interval views...');

    // =========================================================================
    // Traffic — 5m rollup
    // =========================================================================
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.network_map_traffic_5m
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(five_minutes)
        ORDER BY (organization_id, node_id, node_name, node_type, five_minutes)
        AS SELECT
          organization_id,
          node_id,
          node_name,
          node_type,
          toStartOfFiveMinutes(timestamp) AS five_minutes,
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
        GROUP BY organization_id, node_id, node_name, node_type, five_minutes
      `,
    });

    // =========================================================================
    // Traffic — 15m rollup
    // =========================================================================
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.network_map_traffic_15m
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(fifteen_minutes)
        ORDER BY (organization_id, node_id, node_name, node_type, fifteen_minutes)
        AS SELECT
          organization_id,
          node_id,
          node_name,
          node_type,
          toStartOfFifteenMinutes(timestamp) AS fifteen_minutes,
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
        GROUP BY organization_id, node_id, node_name, node_type, fifteen_minutes
      `,
    });

    // =========================================================================
    // Traffic — 6h rollup
    // =========================================================================
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.network_map_traffic_6h
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(six_hours)
        ORDER BY (organization_id, node_id, node_name, node_type, six_hours)
        AS SELECT
          organization_id,
          node_id,
          node_name,
          node_type,
          toStartOfInterval(timestamp, INTERVAL 6 HOUR) AS six_hours,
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
        GROUP BY organization_id, node_id, node_name, node_type, six_hours
      `,
    });

    // =========================================================================
    // Connection Metrics — 5m rollup
    // =========================================================================
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.network_map_connection_metrics_5m
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(five_minutes)
        ORDER BY (organization_id, connection_id, source_node_id, target_node_id, connection_type, five_minutes)
        AS SELECT
          organization_id,
          connection_id,
          source_node_id,
          target_node_id,
          connection_type,
          toStartOfFiveMinutes(timestamp) AS five_minutes,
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
        GROUP BY organization_id, connection_id, source_node_id, target_node_id, connection_type, five_minutes
      `,
    });

    // =========================================================================
    // Connection Metrics — 15m rollup
    // =========================================================================
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.network_map_connection_metrics_15m
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(fifteen_minutes)
        ORDER BY (organization_id, connection_id, source_node_id, target_node_id, connection_type, fifteen_minutes)
        AS SELECT
          organization_id,
          connection_id,
          source_node_id,
          target_node_id,
          connection_type,
          toStartOfFifteenMinutes(timestamp) AS fifteen_minutes,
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
        GROUP BY organization_id, connection_id, source_node_id, target_node_id, connection_type, fifteen_minutes
      `,
    });

    // =========================================================================
    // Connection Metrics — 6h rollup
    // =========================================================================
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.network_map_connection_metrics_6h
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(six_hours)
        ORDER BY (organization_id, connection_id, source_node_id, target_node_id, connection_type, six_hours)
        AS SELECT
          organization_id,
          connection_id,
          source_node_id,
          target_node_id,
          connection_type,
          toStartOfInterval(timestamp, INTERVAL 6 HOUR) AS six_hours,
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
        GROUP BY organization_id, connection_id, source_node_id, target_node_id, connection_type, six_hours
      `,
    });

    this.log('Network map interval views created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Dropping network_map interval views...');
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.network_map_connection_metrics_6h` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.network_map_connection_metrics_15m` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.network_map_connection_metrics_5m` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.network_map_traffic_6h` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.network_map_traffic_15m` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.network_map_traffic_5m` });
    this.log('Network map interval views dropped');
  }
}
